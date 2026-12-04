/**
 * Platform-independent handling of OpenAI Realtime server events received on the WebRTC
 * data channel. Kept free of React Native imports so it can be unit-tested in Node.
 *
 * The client only OBSERVES events here. It never sends instructions: the system prompt is
 * built and attached on the server when the ephemeral credential is minted (SPEC §84, §96).
 */
import type { EndVoiceSessionRequest } from '@lingualife/shared';

export type UsageLine = NonNullable<EndVoiceSessionRequest['usage']>[number];

export interface TranscriptTurn {
  role: 'user' | 'assistant';
  text: string;
  occurredAt: string;
}

export interface VoiceTrackerState {
  /** True while the provider's VAD detects the learner speaking. */
  userSpeaking: boolean;
  /** True while AI audio is playing. */
  aiSpeaking: boolean;
  /** Assistant text being spoken right now (subtitles). */
  liveAssistantText: string;
  /** Finalized turns, oldest first. */
  turns: TranscriptTurn[];
  /** Usage summed from `response.done` events (client_reported on the server). */
  usage: Record<UsageLine['unit'], number>;
  /** End-of-speech → first AI audio, in ms. */
  latencySamplesMs: number[];
  lastError: string | null;
  /** The learner asked to stop by voice; the AI called `end_conversation` (companion mode). */
  endRequested: boolean;
  /** Internal: when the learner stopped speaking (epoch ms). */
  speechStoppedAt: number | null;
}

export const MAX_LATENCY_SAMPLES = 500;
export const MAX_KEPT_TURNS = 200;

export function initialTrackerState(): VoiceTrackerState {
  return {
    userSpeaking: false,
    aiSpeaking: false,
    liveAssistantText: '',
    turns: [],
    usage: {
      audio_input_tokens: 0,
      audio_output_tokens: 0,
      text_input_tokens: 0,
      text_output_tokens: 0,
      cached_input_tokens: 0,
      voice_seconds: 0,
      text_messages: 0,
    },
    latencySamplesMs: [],
    lastError: null,
    endRequested: false,
    speechStoppedAt: null,
  };
}

/** Minimal shape of the server events we read. Unknown events are ignored. */
interface RealtimeEvent {
  type?: unknown;
  name?: unknown;
  transcript?: unknown;
  delta?: unknown;
  error?: { message?: unknown } | null;
  response?: { usage?: RealtimeUsage | null } | null;
}

interface RealtimeUsage {
  input_token_details?: {
    text_tokens?: number;
    audio_tokens?: number;
    cached_tokens?: number;
    cached_tokens_details?: { text_tokens?: number; audio_tokens?: number };
  };
  output_token_details?: { text_tokens?: number; audio_tokens?: number };
}

const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

function addTurn(state: VoiceTrackerState, turn: TranscriptTurn): TranscriptTurn[] {
  const turns = [...state.turns, turn];
  return turns.length > MAX_KEPT_TURNS ? turns.slice(turns.length - MAX_KEPT_TURNS) : turns;
}

/**
 * Pure reducer: returns the next state for one raw data-channel message.
 * `now` is injected for deterministic tests.
 */
export function reduceRealtimeEvent(
  state: VoiceTrackerState,
  raw: string,
  now: number,
): VoiceTrackerState {
  let event: RealtimeEvent;
  try {
    event = JSON.parse(raw) as RealtimeEvent;
  } catch {
    return state;
  }
  switch (event.type) {
    case 'input_audio_buffer.speech_started':
      return { ...state, userSpeaking: true, speechStoppedAt: null };

    case 'input_audio_buffer.speech_stopped':
      return { ...state, userSpeaking: false, speechStoppedAt: now };

    // WebRTC-only event: the provider started sending AI audio to the peer connection.
    case 'output_audio_buffer.started': {
      const next = { ...state, aiSpeaking: true, liveAssistantText: '' };
      if (state.speechStoppedAt !== null && state.latencySamplesMs.length < MAX_LATENCY_SAMPLES) {
        const ms = Math.max(0, Math.min(60_000, Math.round(now - state.speechStoppedAt)));
        next.latencySamplesMs = [...state.latencySamplesMs, ms];
      }
      next.speechStoppedAt = null;
      return next;
    }

    case 'output_audio_buffer.stopped':
    case 'output_audio_buffer.cleared':
      return { ...state, aiSpeaking: false };

    case 'response.output_audio_transcript.delta':
      return typeof event.delta === 'string'
        ? { ...state, liveAssistantText: state.liveAssistantText + event.delta }
        : state;

    case 'response.output_audio_transcript.done': {
      const text = typeof event.transcript === 'string' ? event.transcript.trim() : '';
      if (!text) return state;
      return {
        ...state,
        liveAssistantText: text,
        turns: addTurn(state, {
          role: 'assistant',
          text,
          occurredAt: new Date(now).toISOString(),
        }),
      };
    }

    case 'conversation.item.input_audio_transcription.completed': {
      const text = typeof event.transcript === 'string' ? event.transcript.trim() : '';
      if (!text) return state;
      return {
        ...state,
        turns: addTurn(state, { role: 'user', text, occurredAt: new Date(now).toISOString() }),
      };
    }

    case 'response.done': {
      const u = event.response?.usage;
      if (!u) return state;
      const inD = u.input_token_details ?? {};
      const outD = u.output_token_details ?? {};
      const cachedAudio = n(inD.cached_tokens_details?.audio_tokens);
      const cachedText = n(inD.cached_tokens_details?.text_tokens);
      // Cached tokens are a subset of input tokens: count them once, at the cached rate.
      const usage = { ...state.usage };
      usage.audio_input_tokens += Math.max(0, n(inD.audio_tokens) - cachedAudio);
      usage.text_input_tokens += Math.max(0, n(inD.text_tokens) - cachedText);
      usage.cached_input_tokens += n(inD.cached_tokens);
      usage.audio_output_tokens += n(outD.audio_tokens);
      usage.text_output_tokens += n(outD.text_tokens);
      return { ...state, usage };
    }

    // The model asks the app to end the session (companion mode, learner said goodbye).
    case 'response.function_call_arguments.done':
      return event.name === 'end_conversation' ? { ...state, endRequested: true } : state;

    case 'error': {
      const message =
        typeof event.error?.message === 'string' ? event.error.message : 'Voice provider error';
      return { ...state, lastError: message };
    }

    default:
      return state;
  }
}

/** Usage lines for the end-of-session report (non-zero token units only). */
export function usageReport(state: VoiceTrackerState): UsageLine[] {
  const units = [
    'audio_input_tokens',
    'audio_output_tokens',
    'text_input_tokens',
    'text_output_tokens',
    'cached_input_tokens',
  ] as const;
  return units
    .map((unit) => ({ unit, quantity: Math.round(state.usage[unit]) }))
    .filter((l) => l.quantity > 0);
}

/** Formats seconds as m:ss. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
