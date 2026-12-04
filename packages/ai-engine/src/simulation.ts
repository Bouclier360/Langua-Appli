import type {
  ChatProvider,
  ChatRequest,
  ChatResult,
  VoiceSessionGrant,
  VoiceSessionProvider,
  VoiceSessionRequest,
} from './types';

/**
 * Development-only simulation providers (SPEC §118: "A clearly labeled development-only
 * simulation mode is acceptable for testing"). Every reply is visibly marked as simulated.
 * The API refuses to register these providers when NODE_ENV=production.
 */
export const SIMULATION_NOTICE =
  'SIMULATION — development mode. No AI provider is called; replies are canned test text.';

export class SimulationVoiceProvider implements VoiceSessionProvider {
  readonly id = 'simulation';
  async createSession(req: VoiceSessionRequest): Promise<VoiceSessionGrant> {
    return {
      provider: this.id,
      model: 'simulation',
      expiresAt: new Date(Date.now() + req.credentialTtlSeconds * 1000),
      transport: { kind: 'simulation', notice: SIMULATION_NOTICE },
    };
  }
}

export class SimulationChatProvider implements ChatProvider {
  readonly id = 'simulation';
  async complete(req: ChatRequest): Promise<ChatResult> {
    const last = req.messages.at(-1)?.content ?? '';
    return {
      text: `[SIMULATION] You said: "${last.slice(0, 200)}". (No AI provider is configured.)`,
      provider: this.id,
      model: 'simulation',
      refused: false,
      usage: { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 },
    };
  }
}
