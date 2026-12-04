/**
 * Core domain vocabulary shared by the API, the engines and the mobile app.
 * Keep these lists as the single source of truth (SPEC §93).
 */

export const PRODUCT_IDS = ['speak', 'academy', 'character_studio'] as const;
export type ProductId = (typeof PRODUCT_IDS)[number];

/** Age bands drive safety policy (SPEC §86). Phase 1 only enables `adult`. */
export const AGE_BANDS = ['adult', 'teen', 'child'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

/** SPEC §23 correction modes. Gentle is the default. */
export const CORRECTION_MODES = [
  'conversation_only',
  'gentle',
  'balanced',
  'intensive',
  'end_of_session_review',
  'adaptive',
] as const;
export type CorrectionMode = (typeof CORRECTION_MODES)[number];
export const DEFAULT_CORRECTION_MODE: CorrectionMode = 'gentle';

/** SPEC §22 — self-declared or estimated, never presented as certification. */
export const CEFR_LEVELS = ['pre_a1', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

/** SPEC §30. Only `free_talk` is enabled in Phase 1; others arrive as presets later. */
/**
 * free_talk: open practice conversation.
 * companion: hands-busy partner (working, driving) started in one tap; short spoken turns,
 * never asks the learner to look at or touch the screen, uses the learner's saved topics.
 */
export const CONVERSATION_MODES = ['free_talk', 'companion'] as const;
export type ConversationMode = (typeof CONVERSATION_MODES)[number];

/** Languages the app interface is available in (independent of the language learned). */
export const UI_LANGUAGES = ['en', 'fr'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

/** ISO 639-1 codes for languages the platform knows about. */
export const LANGUAGE_CODES = ['en', 'fr', 'es', 'pt', 'de', 'ht'] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export const TENANT_KINDS = ['individual', 'family'] as const;
export type TenantKind = (typeof TENANT_KINDS)[number];

/** SPEC §9 roles, scoped to a tenant membership. Platform roles live on the user. */
export const MEMBERSHIP_ROLES = [
  'owner',
  'family_admin',
  'adult_member',
  'teen_learner',
  'child_learner',
] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const PLATFORM_ROLES = ['user', 'support_admin', 'super_admin'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const SESSION_CHANNELS = ['voice', 'text'] as const;
export type SessionChannel = (typeof SESSION_CHANNELS)[number];

export const SESSION_STATUSES = ['created', 'active', 'ended', 'failed', 'expired'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Consents that must exist before AI processing (SPEC §85, §34). */
export const CONSENT_TYPES = ['terms', 'privacy', 'ai_processing'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

/** Entitlement keys. Values (limits) are stored in the database, never hard-coded (SPEC §74). */
export const ENTITLEMENT_KEYS = ['speak.voice', 'speak.text'] as const;
export type EntitlementKey = (typeof ENTITLEMENT_KEYS)[number];

/** Usage units tracked for cost management (SPEC §83). */
export const USAGE_UNITS = [
  'audio_input_tokens',
  'audio_output_tokens',
  'text_input_tokens',
  'text_output_tokens',
  'cached_input_tokens',
  'voice_seconds',
  'text_messages',
] as const;
export type UsageUnit = (typeof USAGE_UNITS)[number];

/** Where a usage figure came from. Client-reported numbers are never trusted for billing. */
export const USAGE_SOURCES = [
  'provider',
  'client_reported',
  'server_measured',
  'server_estimate',
] as const;
export type UsageSource = (typeof USAGE_SOURCES)[number];
