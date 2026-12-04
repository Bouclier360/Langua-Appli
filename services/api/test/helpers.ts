import type { FastifyInstance } from 'fastify';
import postgres from 'postgres';
import {
  SimulationChatProvider,
  SimulationModerator,
  SimulationVoiceProvider,
  type ChatProvider,
  type ContentModerator,
  type VoiceSessionProvider,
} from '@lingualife/ai-engine';
import { createDatabase, runMigrations, seed, type DatabaseHandle } from '@lingualife/database';
import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:54329/lingualife_test';

export async function resetDatabase(): Promise<void> {
  const sql = postgres(TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
  await sql.unsafe(
    'drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;',
  );
  await sql.end();
  await runMigrations(TEST_DATABASE_URL);
}

export interface TestContext {
  app: FastifyInstance;
  handle: DatabaseHandle;
  clock: { now: Date };
}

export async function createTestApp(
  overrides: {
    voiceProvider?: VoiceSessionProvider;
    chatProvider?: ChatProvider;
    moderator?: ContentModerator;
    env?: Record<string, string>;
  } = {},
): Promise<TestContext> {
  const handle = createDatabase(TEST_DATABASE_URL, { max: 5 });
  await seed(handle.db);
  const config = loadConfig({
    NODE_ENV: 'test',
    DATABASE_URL: TEST_DATABASE_URL,
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234',
    BETTER_AUTH_URL: 'http://localhost:3000',
    SAFETY_ID_SALT: 'test-salt-test-salt',
    VOICE_PROVIDER: 'simulation',
    CHAT_PROVIDER: 'simulation',
    ...overrides.env,
  });
  const clock = { now: new Date('2026-12-04T12:00:00Z') };
  const app = await buildApp({
    config,
    db: handle.db,
    voiceProvider: overrides.voiceProvider ?? new SimulationVoiceProvider(),
    chatProvider: overrides.chatProvider ?? new SimulationChatProvider(),
    moderator: overrides.moderator ?? new SimulationModerator(),
    now: () => clock.now,
  });
  return { app, handle, clock };
}

let counter = 0;

/** Signs up a new user and returns a bearer token. */
export async function signUp(app: FastifyInstance, name = 'Test User'): Promise<string> {
  counter += 1;
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/sign-up/email',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
    payload: {
      email: `user${counter}-${Date.now()}@example.test`,
      password: 'correct-horse-battery',
      name,
    },
  });
  const token = res.headers['set-auth-token'];
  if (res.statusCode !== 200 || typeof token !== 'string') {
    throw new Error(`Sign-up failed: ${res.statusCode} ${res.body}`);
  }
  return token;
}

export const auth = (token: string) => ({ authorization: `Bearer ${token}` });

export const ONBOARDING = {
  displayName: 'Marie',
  ageBand: 'adult',
  nativeLanguage: 'fr',
  selfReportedLevel: 'a2',
  goal: 'practice_speaking',
  consents: [
    { type: 'terms', version: '2026-12' },
    { type: 'privacy', version: '2026-12' },
    { type: 'ai_processing', version: '2026-12' },
  ],
} as const;

/** Signs up and onboards a user; returns the token and their profile id. */
export async function onboardedUser(
  app: FastifyInstance,
): Promise<{ token: string; profileId: string }> {
  const token = await signUp(app);
  const res = await app.inject({
    method: 'POST',
    url: '/v1/onboarding',
    headers: auth(token),
    payload: ONBOARDING,
  });
  if (res.statusCode !== 200) throw new Error(`Onboarding failed: ${res.body}`);
  return { token, profileId: res.json().profiles[0].id };
}
