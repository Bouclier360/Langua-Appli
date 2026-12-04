import type { EntitlementLimits } from './schema';

/**
 * Reference data. All commercial values live in the database and can be changed
 * without code changes (SPEC §74). These are only the initial values.
 * Phase 1 limits follow owner decision D9 (proposed defaults, adjustable).
 */
export const PRODUCTS = [
  { id: 'speak', name: 'LinguaLife Speak', enabled: true },
  { id: 'academy', name: 'LinguaLife Academy', enabled: false },
  { id: 'character_studio', name: 'Character Studio', enabled: false },
] as const;

export const PLANS: { id: string; productId: string; name: string; isDefault: boolean }[] = [
  { id: 'speak_free', productId: 'speak', name: 'Speak Free (Phase 1 internal)', isDefault: true },
];

export const PLAN_ENTITLEMENTS: {
  planId: string;
  entitlementKey: string;
  limits: EntitlementLimits;
}[] = [
  {
    planId: 'speak_free',
    entitlementKey: 'speak.voice',
    limits: { dailyVoiceSeconds: 30 * 60, maxSessionSeconds: 20 * 60, maxConcurrentSessions: 1 },
  },
  { planId: 'speak_free', entitlementKey: 'speak.text', limits: { dailyTextMessages: 200 } },
];

export const FEATURE_FLAGS = [
  { key: 'product.academy', enabled: false, description: 'Academy product (Phase 3)' },
  { key: 'product.character_studio', enabled: false, description: 'Character Studio (Phase 6)' },
  {
    key: 'age.teen',
    enabled: false,
    description: 'Teen profiles (requires safety review, SPEC §86)',
  },
  {
    key: 'age.child',
    enabled: false,
    description: 'Child profiles (requires safety review, SPEC §86)',
  },
  {
    key: 'speak.web_retrieval',
    enabled: false,
    description: 'Verified web retrieval (SPEC §14, Phase 2)',
  },
] as const;

const OPENAI_SOURCE =
  'https://developers.openai.com/api/docs/pricing (verified via official search index 2026-12-04)';
const ANTHROPIC_SOURCE = 'Anthropic model pricing (cached 2026-11-03)';

/** USD per 1M units. Must be re-confirmed against the provider pages (PHASE_0_PLAN §0). */
export const PRICE_TABLES: {
  provider: string;
  model: string;
  version: string;
  prices: Record<string, number>;
  source: string;
}[] = [
  {
    provider: 'openai',
    model: 'gpt-realtime-2.1-mini',
    version: '2026-12-04',
    prices: {
      audio_input_tokens: 10,
      cached_input_tokens: 0.3,
      audio_output_tokens: 20,
      text_input_tokens: 0.6,
      text_output_tokens: 2.4,
    },
    source: OPENAI_SOURCE,
  },
  {
    provider: 'openai',
    model: 'gpt-realtime-2.1',
    version: '2026-12-04',
    prices: {
      audio_input_tokens: 32,
      cached_input_tokens: 0.4,
      audio_output_tokens: 64,
      text_input_tokens: 4,
      text_output_tokens: 24,
    },
    source: OPENAI_SOURCE,
  },
  {
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    version: '2026-11-03',
    prices: { text_input_tokens: 0.1, cached_input_tokens: 0.01, text_output_tokens: 0.5 },
    source: ANTHROPIC_SOURCE,
  },
  {
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    version: '2026-11-03',
    prices: { text_input_tokens: 2, cached_input_tokens: 0.1, text_output_tokens: 10 },
    source: ANTHROPIC_SOURCE,
  },
];
