/**
 * HTTP API contracts shared between `services/api` and `apps/mobile`.
 * Every request body is validated with these schemas on the server.
 */
import { z } from 'zod';
import {
  AGE_BANDS,
  CEFR_LEVELS,
  CONSENT_TYPES,
  CONVERSATION_MODES,
  CORRECTION_MODES,
  LANGUAGE_CODES,
  UI_LANGUAGES,
  USAGE_UNITS,
} from './domain';

export const languageCodeSchema = z.enum(LANGUAGE_CODES);

/* ---------- Onboarding & profile ---------- */

export const onboardingRequestSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  ageBand: z.enum(AGE_BANDS),
  nativeLanguage: languageCodeSchema,
  selfReportedLevel: z.enum(CEFR_LEVELS).optional(),
  goal: z.enum(['practice_speaking', 'professional_english', 'learn_language']),
  consents: z
    .array(z.object({ type: z.enum(CONSENT_TYPES), version: z.string().min(1).max(20) }))
    .min(1),
});
export type OnboardingRequest = z.infer<typeof onboardingRequestSchema>;

export const profileSettingsSchema = z.object({
  correctionMode: z.enum(CORRECTION_MODES),
  speakingSpeed: z.number().min(0.5).max(1.5),
  subtitlesEnabled: z.boolean(),
  keepTranscripts: z.boolean(),
  selfReportedLevel: z.enum(CEFR_LEVELS).nullable(),
  nativeLanguage: languageCodeSchema,
});
export type ProfileSettings = z.infer<typeof profileSettingsSchema>;
export const updateProfileSettingsSchema = profileSettingsSchema.partial();
export type UpdateProfileSettings = z.infer<typeof updateProfileSettingsSchema>;

export const profileResponseSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  displayName: z.string(),
  ageBand: z.enum(AGE_BANDS),
  targetLanguage: languageCodeSchema,
  settings: profileSettingsSchema,
});
export type ProfileResponse = z.infer<typeof profileResponseSchema>;

export const meResponseSchema = z.object({
  user: z.object({ id: z.string(), email: z.string(), name: z.string() }),
  onboarded: z.boolean(),
  profiles: z.array(profileResponseSchema),
  lastProduct: z.enum(['speak', 'academy', 'character_studio']).nullable(),
  /** Interface language chosen by the user; null means "follow the device". */
  uiLanguage: z.enum(UI_LANGUAGES).nullable(),
  enabledProducts: z.array(z.enum(['speak', 'academy', 'character_studio'])),
});
export type MeResponse = z.infer<typeof meResponseSchema>;

export const updateUiLanguageSchema = z.object({ uiLanguage: z.enum(UI_LANGUAGES).nullable() });
export type UpdateUiLanguage = z.infer<typeof updateUiLanguageSchema>;

/* ---------- Quotas ---------- */

export const quotaStatusSchema = z.object({
  voiceSecondsUsedToday: z.number().int().nonnegative(),
  voiceSecondsDailyLimit: z.number().int().nonnegative(),
  maxSessionSeconds: z.number().int().positive(),
  textMessagesUsedToday: z.number().int().nonnegative(),
  textMessagesDailyLimit: z.number().int().nonnegative(),
});
export type QuotaStatus = z.infer<typeof quotaStatusSchema>;

/* ---------- Voice sessions ---------- */

export const startVoiceSessionRequestSchema = z.object({
  profileId: z.string().min(1),
  mode: z.enum(CONVERSATION_MODES).default('free_talk'),
  topic: z.string().trim().max(200).optional(),
});
export type StartVoiceSessionRequest = z.input<typeof startVoiceSessionRequestSchema>;

/** Transport descriptor the client uses to connect directly to the voice provider. */
export const voiceTransportSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('openai_webrtc'),
    /** Short-lived client secret. Never a permanent API key (SPEC §13, §84). */
    clientSecret: z.string(),
    /** Endpoint for the SDP offer/answer exchange. */
    sdpUrl: z.string().url(),
    model: z.string(),
  }),
  z.object({
    kind: z.literal('simulation'),
    /** Development-only simulated provider. Never enabled in production (SPEC §118). */
    notice: z.string(),
  }),
]);
export type VoiceTransport = z.infer<typeof voiceTransportSchema>;

export const startVoiceSessionResponseSchema = z.object({
  sessionId: z.string(),
  provider: z.string(),
  model: z.string(),
  transport: voiceTransportSchema,
  /** Seconds after which the client must end the session. */
  maxDurationSeconds: z.number().int().positive(),
  expiresAt: z.string(),
});
export type StartVoiceSessionResponse = z.infer<typeof startVoiceSessionResponseSchema>;

export const usageReportSchema = z.object({
  unit: z.enum(USAGE_UNITS),
  quantity: z.number().int().nonnegative(),
});

export const latencySampleSchema = z.object({
  /** ms from end of user speech (VAD stop) to first AI audio. */
  endOfSpeechToFirstAudioMs: z.number().int().nonnegative().max(60_000),
});

export const endVoiceSessionRequestSchema = z.object({
  reason: z.enum(['user_ended', 'time_limit', 'network_error', 'app_background', 'error']),
  /** Usage as reported by the provider events received on the client. Marked client_reported. */
  usage: z.array(usageReportSchema).max(20).default([]),
  latencySamples: z.array(latencySampleSchema).max(500).default([]),
});
export type EndVoiceSessionRequest = z.input<typeof endVoiceSessionRequestSchema>;

export const endVoiceSessionResponseSchema = z.object({
  sessionId: z.string(),
  durationSeconds: z.number().int().nonnegative(),
  estimatedCostUsd: z.number().nonnegative(),
  costIsEstimate: z.literal(true),
});
export type EndVoiceSessionResponse = z.infer<typeof endVoiceSessionResponseSchema>;

export const transcriptTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().max(8000),
  occurredAt: z.string().datetime(),
});
export const appendTranscriptRequestSchema = z.object({
  turns: z.array(transcriptTurnSchema).min(1).max(50),
});
export type AppendTranscriptRequest = z.infer<typeof appendTranscriptRequestSchema>;

/* ---------- Text fallback ---------- */

export const textMessageRequestSchema = z.object({
  profileId: z.string().min(1),
  /** Existing text or voice session to continue; omitted to start a new text session. */
  sessionId: z.string().optional(),
  message: z.string().trim().min(1).max(4000),
  /**
   * Recent turns of this text conversation, held by the client so the server does not
   * need to store conversation content (SPEC §85). The system prompt stays server-side.
   */
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(4000) }))
    .max(20)
    .default([]),
});
export type TextMessageRequest = z.input<typeof textMessageRequestSchema>;

export const textMessageResponseSchema = z.object({
  sessionId: z.string(),
  reply: z.string(),
  provider: z.string(),
  model: z.string(),
});
export type TextMessageResponse = z.infer<typeof textMessageResponseSchema>;

/* ---------- Companion topics ("Mes sujets") ---------- */

export const MAX_COMPANION_TOPICS = 20;

export const createCompanionTopicSchema = z.object({
  title: z.string().trim().min(2).max(80),
  /** Optional details: vocabulary, context, what the learner wants to practise. */
  notes: z.string().trim().max(1000).default(''),
});
export type CreateCompanionTopic = z.input<typeof createCompanionTopicSchema>;

export const companionTopicSchema = z.object({
  id: z.string(),
  title: z.string(),
  notes: z.string(),
  createdAt: z.string(),
});
export type CompanionTopic = z.infer<typeof companionTopicSchema>;

export const companionTopicListSchema = z.object({ topics: z.array(companionTopicSchema) });

/* ---------- Errors ---------- */

export const API_ERROR_CODES = [
  'unauthorized',
  'forbidden',
  'not_found',
  'validation_failed',
  'not_onboarded',
  'consent_required',
  'age_restricted',
  'entitlement_missing',
  'daily_limit_reached',
  'concurrent_session_limit',
  'platform_budget_exhausted',
  'provider_unavailable',
  'provider_not_configured',
  'rate_limited',
  'topic_rejected',
  'topic_limit_reached',
  'internal_error',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export const apiErrorSchema = z.object({
  error: z.object({ code: z.enum(API_ERROR_CODES), message: z.string() }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
