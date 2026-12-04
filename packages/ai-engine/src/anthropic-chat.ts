import Anthropic from '@anthropic-ai/sdk';
import { ProviderError, type ChatProvider, type ChatRequest, type ChatResult } from './types';

/**
 * Anthropic adapter for text conversations (text fallback, later: analysis tasks).
 * The system prompt is sent with cache_control so the long, stable Speak prompt is
 * cached across turns (SPEC §82 — efficient context management).
 */
export interface AnthropicChatConfig {
  apiKey: string | undefined;
  timeoutMs?: number;
  client?: Anthropic;
}

export class AnthropicChatProvider implements ChatProvider {
  readonly id = 'anthropic';
  private readonly client: Anthropic | null;

  constructor(config: AnthropicChatConfig) {
    this.client =
      config.client ??
      (config.apiKey
        ? new Anthropic({
            apiKey: config.apiKey,
            timeout: config.timeoutMs ?? 30_000,
            maxRetries: 2,
          })
        : null);
  }

  async complete(req: ChatRequest, signal?: AbortSignal): Promise<ChatResult> {
    if (!this.client) {
      throw new ProviderError(this.id, 'not_configured', 'ANTHROPIC_API_KEY is not set');
    }
    let message: Anthropic.Message;
    try {
      message = await this.client.messages.create(
        {
          model: req.model,
          max_tokens: req.maxTokens,
          system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }],
          messages: req.messages,
          output_config: { effort: 'low' },
          metadata: { user_id: req.safetyIdentifier.slice(0, 256) },
        },
        signal ? { signal } : undefined,
      );
    } catch (err) {
      if (err instanceof Anthropic.APIConnectionTimeoutError) {
        throw new ProviderError(this.id, 'timeout', 'Anthropic request timed out');
      }
      if (err instanceof Anthropic.APIConnectionError) {
        throw new ProviderError(this.id, 'unavailable', 'Could not reach Anthropic');
      }
      if (err instanceof Anthropic.APIError) {
        const status = err.status ?? 0;
        throw new ProviderError(
          this.id,
          status === 429 || status >= 500 ? 'unavailable' : 'rejected',
          `Anthropic request failed with status ${status}`,
          status,
        );
      }
      throw err;
    }

    const text = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();

    return {
      text,
      provider: this.id,
      model: message.model,
      refused: message.stop_reason === 'refusal',
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
        cachedInputTokens: message.usage.cache_read_input_tokens ?? 0,
      },
    };
  }
}
