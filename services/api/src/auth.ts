import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer } from 'better-auth/plugins';
import { expo } from '@better-auth/expo';
import { account, session, user, verification, type Database } from '@lingualife/database';
import type { AppConfig } from './config';

/**
 * Authentication (SPEC §84). Better Auth is self-hosted: identities live in our own
 * PostgreSQL database, which keeps the platform portable (SPEC §81).
 * Phase 1: email + password. Apple / Google sign-in and email verification come later
 * (see KNOWN_LIMITATIONS.md).
 */
export function createAuth(db: Database, config: AppConfig) {
  return betterAuth({
    appName: 'LinguaLife AI',
    baseURL: config.BETTER_AUTH_URL,
    basePath: '/api/auth',
    secret: config.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    trustedOrigins: [`${config.APP_SCHEME}://`, ...config.trustedOrigins],
    rateLimit: { enabled: config.NODE_ENV !== 'test', window: 60, max: 30 },
    plugins: [expo(), bearer()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
