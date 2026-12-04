import { z } from 'zod';

/**
 * Environment configuration. Secrets come only from environment variables (Replit Secrets
 * in hosted environments); nothing secret is ever committed (SPEC §84, §119).
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  DATABASE_URL: z.string().min(1),

  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  /** Public base URL of this API, e.g. https://lingualife-api.example.repl.co */
  BETTER_AUTH_URL: z.string().url(),
  /** Comma-separated extra trusted origins (web app URL, Expo dev URLs). */
  TRUSTED_ORIGINS: z.string().default(''),
  /** Deep-link scheme of the mobile app (app.json "scheme"). */
  APP_SCHEME: z.string().default('lingualife'),

  VOICE_PROVIDER: z.enum(['openai', 'simulation']).default('openai'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_REALTIME_MODEL: z.string().default('gpt-realtime-2.1-mini'),
  OPENAI_REALTIME_VOICE: z.string().default('marin'),
  OPENAI_TRANSCRIPTION_MODEL: z.string().default('gpt-4o-mini-transcribe'),
  OPENAI_MODERATION_MODEL: z.string().default('omni-moderation-latest'),
  VOICE_CREDENTIAL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(120),

  CHAT_PROVIDER: z.enum(['anthropic', 'simulation']).default('anthropic'),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_CHAT_MODEL: z.string().default('claude-haiku-5-5'),

  /** Hard platform-wide AI spending cap per calendar month, in USD (SPEC §83). */
  PLATFORM_MONTHLY_BUDGET_USD: z.coerce.number().nonnegative().default(100),
  /** Salt for the pseudonymous safety identifier sent to providers. */
  SAFETY_ID_SALT: z.string().min(16),
  /** Version of the terms / privacy / AI-processing texts the user must accept. */
  CONSENT_VERSION: z.string().default('2026-12'),
});

export type AppConfig = z.infer<typeof envSchema> & { trustedOrigins: string[] };

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const cfg = parsed.data;
  if (cfg.NODE_ENV === 'production') {
    if (cfg.VOICE_PROVIDER === 'simulation' || cfg.CHAT_PROVIDER === 'simulation') {
      throw new Error('Simulation providers are development-only and cannot run in production.');
    }
  }
  const trustedOrigins = cfg.TRUSTED_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return { ...cfg, trustedOrigins };
}
