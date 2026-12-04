/**
 * Phase 1 database schema (subset of SPEC §93, designed to extend without rewrites).
 * Rules: every business row carries tenant_id; foreign keys everywhere; deletion cascades
 * from user/tenant so account deletion removes personal data.
 */
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Identity — tables managed by Better Auth (model names: user, session, account, verification) */
/* ------------------------------------------------------------------ */

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [index('session_user_idx').on(t.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('account_user_idx').on(t.userId)],
);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Platform                                                            */
/* ------------------------------------------------------------------ */

export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  /** SPEC §10: remember the last selected product. */
  lastProduct: text('last_product'),
  /** Interface language chosen by the user ('en' | 'fr'); null = follow the device. */
  uiLanguage: text('ui_language'),
  /** SPEC §9 platform role. Support staff get no automatic access to private content. */
  platformRole: text('platform_role').notNull().default('user'),
  updatedAt: updatedAt(),
});

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: text('kind').notNull(), // individual | family
  name: text('name').notNull(),
  createdAt: createdAt(),
});

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('memberships_tenant_user_uq').on(t.tenantId, t.userId),
    index('memberships_user_idx').on(t.userId),
  ],
);

export const consents = pgTable(
  'consents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    version: text('version').notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [index('consents_user_type_idx').on(t.userId, t.type)],
);

export const learningProfiles = pgTable(
  'learning_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    /** Null for family profiles without their own login (future). */
    userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    ageBand: text('age_band').notNull(),
    nativeLanguage: text('native_language').notNull(),
    targetLanguage: text('target_language').notNull().default('en'),
    goal: text('goal').notNull(),
    selfReportedLevel: text('self_reported_level'),
    correctionMode: text('correction_mode').notNull().default('gentle'),
    speakingSpeed: real('speaking_speed').notNull().default(1),
    subtitlesEnabled: boolean('subtitles_enabled').notNull().default(true),
    /** Transcripts are NOT kept unless the learner opts in (SPEC §85, decision D12). */
    keepTranscripts: boolean('keep_transcripts').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('profiles_tenant_idx').on(t.tenantId), index('profiles_user_idx').on(t.userId)],
);

/**
 * Subjects the learner wants the companion to talk about ("Mes sujets").
 * Only topics that passed moderation are stored; they are injected into the companion
 * prompt as quoted learner data, never as instructions.
 */
export const companionTopics = pgTable(
  'companion_topics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => learningProfiles.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    notes: text('notes').notNull().default(''),
    /** Which moderation check approved it (e.g. "openai:omni-moderation-latest"). */
    moderatedBy: text('moderated_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('companion_topics_profile_idx').on(t.profileId, t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* Products, plans and entitlements (SPEC §74 — all values configurable) */
/* ------------------------------------------------------------------ */

export const products = pgTable('products', {
  id: text('id').primaryKey(), // speak | academy | character_studio
  name: text('name').notNull(),
  enabled: boolean('enabled').notNull().default(false),
});

export const subscriptionPlans = pgTable('subscription_plans', {
  id: text('id').primaryKey(),
  productId: text('product_id')
    .notNull()
    .references(() => products.id),
  name: text('name').notNull(),
  /** Plan assigned automatically at onboarding. */
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: createdAt(),
});

export interface EntitlementLimits {
  dailyVoiceSeconds?: number;
  maxSessionSeconds?: number;
  maxConcurrentSessions?: number;
  dailyTextMessages?: number;
}

export const planEntitlements = pgTable(
  'plan_entitlements',
  {
    planId: text('plan_id')
      .notNull()
      .references(() => subscriptionPlans.id, { onDelete: 'cascade' }),
    entitlementKey: text('entitlement_key').notNull(),
    limits: jsonb('limits').$type<EntitlementLimits>().notNull().default({}),
  },
  (t) => [primaryKey({ columns: [t.planId, t.entitlementKey] })],
);

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    planId: text('plan_id')
      .notNull()
      .references(() => subscriptionPlans.id),
    status: text('status').notNull().default('active'), // active | canceled | expired
    source: text('source').notNull().default('internal'), // internal | apple | google | stripe (later)
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull().defaultNow(),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('subscriptions_tenant_idx').on(t.tenantId)],
);

export const featureFlags = pgTable('feature_flags', {
  key: text('key').primaryKey(),
  enabled: boolean('enabled').notNull().default(false),
  description: text('description').notNull(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Conversations                                                      */
/* ------------------------------------------------------------------ */

export const conversationSessions = pgTable(
  'conversation_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => learningProfiles.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    channel: text('channel').notNull(), // voice | text
    mode: text('mode').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    promptVersion: text('prompt_version').notNull(),
    status: text('status').notNull().default('created'),
    maxDurationSeconds: integer('max_duration_seconds').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    durationSeconds: integer('duration_seconds'),
    endReason: text('end_reason'),
    latencyP50Ms: integer('latency_p50_ms'),
    latencyP90Ms: integer('latency_p90_ms'),
    latencySampleCount: integer('latency_sample_count').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    index('sessions_tenant_idx').on(t.tenantId),
    index('sessions_profile_started_idx').on(t.profileId, t.startedAt),
    index('sessions_user_status_idx').on(t.userId, t.status),
  ],
);

export const conversationTurns = pgTable(
  'conversation_turns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => conversationSessions.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    text: text('text').notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('turns_session_idx').on(t.sessionId, t.occurredAt)],
);

/* ------------------------------------------------------------------ */
/* Usage and cost (SPEC §83 — estimates are labeled as such)           */
/* ------------------------------------------------------------------ */

export const usageRecords = pgTable(
  'usage_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    profileId: uuid('profile_id').references(() => learningProfiles.id, { onDelete: 'set null' }),
    sessionId: uuid('session_id').references(() => conversationSessions.id, {
      onDelete: 'set null',
    }),
    productId: text('product_id').notNull(),
    feature: text('feature').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    unit: text('unit').notNull(),
    quantity: bigint('quantity', { mode: 'number' }).notNull(),
    source: text('source').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('usage_tenant_time_idx').on(t.tenantId, t.recordedAt),
    index('usage_profile_unit_time_idx').on(t.profileId, t.unit, t.recordedAt),
  ],
);

export const costRecords = pgTable(
  'cost_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    sessionId: uuid('session_id').references(() => conversationSessions.id, {
      onDelete: 'set null',
    }),
    productId: text('product_id').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    amountUsd: numeric('amount_usd', { precision: 14, scale: 6, mode: 'number' }).notNull(),
    isEstimate: boolean('is_estimate').notNull().default(true),
    priceTableId: uuid('price_table_id').references(() => providerPriceTables.id),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('cost_time_idx').on(t.recordedAt),
    index('cost_tenant_time_idx').on(t.tenantId, t.recordedAt),
  ],
);

export const providerPriceTables = pgTable(
  'provider_price_tables',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    version: text('version').notNull(),
    /** USD per 1M units, keyed by usage unit. */
    prices: jsonb('prices').$type<Record<string, number>>().notNull(),
    source: text('source').notNull(),
    effectiveFrom: timestamp('effective_from', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('price_provider_model_version_uq').on(t.provider, t.model, t.version)],
);

/* ------------------------------------------------------------------ */
/* Governance                                                         */
/* ------------------------------------------------------------------ */

export const safetyEvents = pgTable(
  'safety_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    sessionId: uuid('session_id').references(() => conversationSessions.id, {
      onDelete: 'set null',
    }),
    kind: text('kind').notNull(), // user_report | provider_refusal | policy_block
    severity: text('severity').notNull().default('low'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index('safety_time_idx').on(t.createdAt)],
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorUserId: text('actor_user_id'),
    tenantId: uuid('tenant_id'),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index('audit_time_idx').on(t.createdAt)],
);
