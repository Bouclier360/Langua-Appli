import type { VoiceTransport } from '@lingualife/shared';

/**
 * Provider abstraction layer (SPEC §13). Engines and the API depend only on
 * these interfaces; concrete adapters are selected by configuration.
 */

export interface TurnTakingHint {
  patience: 'high' | 'normal';
}

export interface VoiceSessionRequest {
  model: string;
  instructions: string;
  voice: string;
  speakingSpeed: number;
  turnTaking: TurnTakingHint;
  /** Hard lifetime of the credential, in seconds. */
  credentialTtlSeconds: number;
  /** Stable, non-identifying hash of the end user, for provider abuse monitoring. */
  safetyIdentifier: string;
  /**
   * Lets the learner end the conversation by voice ("bye, stop"): the model calls the
   * `end_conversation` function and the app closes the session (companion mode).
   */
  endConversationTool?: boolean;
}

/** Name of the voice function the app listens for to end a session hands-free. */
export const END_CONVERSATION_TOOL = 'end_conversation';

export interface VoiceSessionGrant {
  provider: string;
  model: string;
  transport: VoiceTransport;
  expiresAt: Date;
}

export interface VoiceSessionProvider {
  readonly id: string;
  createSession(req: VoiceSessionRequest, signal?: AbortSignal): Promise<VoiceSessionGrant>;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  model: string;
  system: string;
  messages: ChatMessage[];
  maxTokens: number;
  safetyIdentifier: string;
}

export interface ChatUsage {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
}

export interface ChatResult {
  text: string;
  provider: string;
  model: string;
  usage: ChatUsage;
  /** True when the provider declined to answer (e.g. a safety refusal). */
  refused: boolean;
}

export interface ChatProvider {
  readonly id: string;
  complete(req: ChatRequest, signal?: AbortSignal): Promise<ChatResult>;
}

/** Raised when a provider fails. Callers must surface it honestly, never invent a reply (SPEC §94). */
export class ProviderError extends Error {
  constructor(
    public readonly provider: string,
    public readonly kind: 'not_configured' | 'unavailable' | 'rejected' | 'timeout',
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}
