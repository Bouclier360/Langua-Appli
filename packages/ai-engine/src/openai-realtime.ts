import {
  END_CONVERSATION_TOOL,
  ProviderError,
  type VoiceSessionGrant,
  type VoiceSessionProvider,
  type VoiceSessionRequest,
} from './types';

/**
 * OpenAI Realtime adapter (speech-to-speech over WebRTC).
 *
 * The server mints a short-lived client secret with POST /v1/realtime/client_secrets,
 * embedding the trusted session configuration; the mobile client then exchanges its
 * SDP offer directly with POST /v1/realtime/calls using that secret.
 * Request shapes follow the GA Realtime API reference; they are verified end to end in
 * spike E0-1 on physical devices (see docs/PHASE_0_PLAN.md).
 */

export interface OpenAIRealtimeConfig {
  apiKey: string | undefined;
  baseUrl?: string;
  /** Model used to produce live subtitles of the learner's speech. */
  transcriptionModel?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface ClientSecretResponse {
  value?: string;
  expires_at?: number;
}

export class OpenAIRealtimeProvider implements VoiceSessionProvider {
  readonly id = 'openai';
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: OpenAIRealtimeConfig) {
    this.baseUrl = (config.baseUrl ?? 'https://api.openai.com').replace(/\/$/, '');
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  /** Builds the provider request body. Exposed for tests. */
  buildClientSecretBody(req: VoiceSessionRequest): Record<string, unknown> {
    return {
      expires_after: { anchor: 'created_at', seconds: req.credentialTtlSeconds },
      session: {
        type: 'realtime',
        model: req.model,
        instructions: req.instructions,
        output_modalities: ['audio'],
        audio: {
          input: {
            transcription: { model: this.config.transcriptionModel ?? 'gpt-4o-mini-transcribe' },
            turn_detection: {
              type: 'semantic_vad',
              // "low" waits longest before taking the turn: beginners need thinking time (SPEC §12).
              eagerness: req.turnTaking.patience === 'high' ? 'low' : 'auto',
              create_response: true,
              interrupt_response: true,
            },
          },
          output: { voice: req.voice, speed: clamp(req.speakingSpeed, 0.25, 1.5) },
        },
        ...(req.endConversationTool
          ? {
              tools: [
                {
                  type: 'function',
                  name: END_CONVERSATION_TOOL,
                  description:
                    'End the conversation. Call it only when the learner clearly asks to stop or says goodbye, after you have said a short goodbye.',
                  parameters: { type: 'object', properties: {}, additionalProperties: false },
                },
              ],
              tool_choice: 'auto',
            }
          : {}),
      },
    };
  }

  async createSession(req: VoiceSessionRequest, signal?: AbortSignal): Promise<VoiceSessionGrant> {
    if (!this.config.apiKey) {
      throw new ProviderError(this.id, 'not_configured', 'OPENAI_API_KEY is not set');
    }
    const timeout = AbortSignal.timeout(this.config.timeoutMs ?? 10_000);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}/v1/realtime/client_secrets`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Safety-Identifier': req.safetyIdentifier.slice(0, 128),
        },
        body: JSON.stringify(this.buildClientSecretBody(req)),
        signal: combined,
      });
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      throw new ProviderError(
        this.id,
        isTimeout ? 'timeout' : 'unavailable',
        `Could not reach OpenAI: ${(err as Error).message}`,
      );
    }
    if (!res.ok) {
      // Do not log the body: it may echo configuration. Status is enough to diagnose.
      throw new ProviderError(
        this.id,
        res.status >= 500 || res.status === 429 ? 'unavailable' : 'rejected',
        `OpenAI client secret request failed with status ${res.status}`,
        res.status,
      );
    }
    const data = (await res.json()) as ClientSecretResponse;
    if (!data.value) {
      throw new ProviderError(
        this.id,
        'rejected',
        'OpenAI response did not include a client secret',
      );
    }
    const expiresAt = data.expires_at
      ? new Date(data.expires_at * 1000)
      : new Date(Date.now() + req.credentialTtlSeconds * 1000);
    return {
      provider: this.id,
      model: req.model,
      expiresAt,
      transport: {
        kind: 'openai_webrtc',
        clientSecret: data.value,
        sdpUrl: `${this.baseUrl}/v1/realtime/calls`,
        model: req.model,
      },
    };
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
