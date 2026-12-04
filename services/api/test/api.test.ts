import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { ProviderError, type VoiceSessionProvider } from '@lingualife/ai-engine';
import {
  conversationSessions,
  featureFlags,
  learningProfiles,
  usageRecords,
} from '@lingualife/database';
import {
  ONBOARDING,
  auth,
  createTestApp,
  onboardedUser,
  resetDatabase,
  signUp,
  type TestContext,
} from './helpers';

let t: TestContext;

beforeAll(async () => {
  await resetDatabase();
  t = await createTestApp();
});

afterAll(async () => {
  await t.app.close();
  await t.handle.close();
});

const startVoice = (token: string, profileId: string, extra: Record<string, unknown> = {}) =>
  t.app.inject({
    method: 'POST',
    url: '/v1/voice/sessions',
    headers: auth(token),
    payload: { profileId, ...extra },
  });

const endVoice = (
  token: string,
  sessionId: string,
  payload: Record<string, unknown> = { reason: 'user_ended' },
) =>
  t.app.inject({
    method: 'POST',
    url: `/v1/voice/sessions/${sessionId}/end`,
    headers: auth(token),
    payload,
  });

describe('authentication', () => {
  it('rejects unauthenticated requests', async () => {
    const res = await t.app.inject({ method: 'GET', url: '/v1/me' });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('unauthorized');
  });

  it('returns a not-onboarded user after sign-up', async () => {
    const token = await signUp(t.app);
    const res = await t.app.inject({ method: 'GET', url: '/v1/me', headers: auth(token) });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      onboarded: false,
      profiles: [],
      enabledProducts: ['speak'],
    });
  });
});

describe('onboarding', () => {
  it('creates a tenant, an adult profile with gentle correction and the free plan', async () => {
    const token = await signUp(t.app);
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/onboarding',
      headers: auth(token),
      payload: ONBOARDING,
    });
    expect(res.statusCode).toBe(200);
    const me = res.json();
    expect(me.onboarded).toBe(true);
    expect(me.lastProduct).toBe('speak');
    expect(me.profiles[0].settings).toMatchObject({
      correctionMode: 'gentle',
      keepTranscripts: false,
      nativeLanguage: 'fr',
    });
    const quota = await t.app.inject({
      method: 'GET',
      url: `/v1/quota?profileId=${me.profiles[0].id}`,
      headers: auth(token),
    });
    expect(quota.json()).toMatchObject({ voiceSecondsDailyLimit: 1800, maxSessionSeconds: 1200 });
  });

  it('refuses minors while the age flags are disabled', async () => {
    const token = await signUp(t.app);
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/onboarding',
      headers: auth(token),
      payload: { ...ONBOARDING, ageBand: 'child' },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('age_restricted');
  });

  it('requires all consents at the current version', async () => {
    const token = await signUp(t.app);
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/onboarding',
      headers: auth(token),
      payload: { ...ONBOARDING, consents: [{ type: 'terms', version: '2026-12' }] },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('consent_required');
  });
});

describe('voice sessions', () => {
  it('starts a simulated session and never returns a permanent key', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const res = await startVoice(token, profileId, { topic: 'cooking' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.transport.kind).toBe('simulation');
    expect(body.maxDurationSeconds).toBe(1200);
    expect(res.headers['cache-control']).toBe('no-store');
    await endVoice(token, body.sessionId);
  });

  it('measures duration on the server, caps it, and ignores client usage for allowances', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const start = await startVoice(token, profileId);
    const { sessionId } = start.json();
    t.clock.now = new Date(t.clock.now.getTime() + 90_000);
    const res = await endVoice(token, sessionId, {
      reason: 'user_ended',
      usage: [{ unit: 'voice_seconds', quantity: 1 }],
      latencySamples: [{ endOfSpeechToFirstAudioMs: 700 }, { endOfSpeechToFirstAudioMs: 900 }],
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ durationSeconds: 90, costIsEstimate: true });

    const [s] = await t.handle.db
      .select()
      .from(conversationSessions)
      .where(eq(conversationSessions.id, sessionId));
    expect(s).toMatchObject({
      status: 'ended',
      latencyP50Ms: 700,
      latencyP90Ms: 900,
      latencySampleCount: 2,
    });

    const quota = await t.app.inject({
      method: 'GET',
      url: `/v1/quota?profileId=${profileId}`,
      headers: auth(token),
    });
    expect(quota.json().voiceSecondsUsedToday).toBe(90);

    // Ending twice is idempotent and does not double-count.
    await endVoice(token, sessionId);
    const again = await t.app.inject({
      method: 'GET',
      url: `/v1/quota?profileId=${profileId}`,
      headers: auth(token),
    });
    expect(again.json().voiceSecondsUsedToday).toBe(90);
  });

  it('allows only one concurrent voice session', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const first = await startVoice(token, profileId);
    expect(first.statusCode).toBe(200);
    const second = await startVoice(token, profileId);
    expect(second.statusCode).toBe(429);
    expect(second.json().error.code).toBe('concurrent_session_limit');
    await endVoice(token, first.json().sessionId);
  });

  it('expires abandoned sessions and charges their full allowed duration', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const first = await startVoice(token, profileId);
    expect(first.statusCode).toBe(200);
    t.clock.now = new Date(t.clock.now.getTime() + (1200 + 121) * 1000);
    const quota = await t.app.inject({
      method: 'GET',
      url: `/v1/quota?profileId=${profileId}`,
      headers: auth(token),
    });
    expect(quota.json().voiceSecondsUsedToday).toBe(1200);
    // Only 600 s remain today, so the next session is capped to that.
    const next = await startVoice(token, profileId);
    expect(next.statusCode).toBe(200);
    expect(next.json().maxDurationSeconds).toBe(600);
    await endVoice(token, next.json().sessionId);
  });

  it('refuses a new session once the daily allowance is used', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const [profile] = await t.handle.db
      .select()
      .from(learningProfiles)
      .where(eq(learningProfiles.id, profileId));
    await t.handle.db.insert(usageRecords).values({
      tenantId: profile!.tenantId,
      profileId,
      productId: 'speak',
      feature: 'voice_conversation',
      provider: 'simulation',
      model: 'simulation',
      unit: 'voice_seconds',
      quantity: 1790,
      source: 'server_estimate',
      recordedAt: t.clock.now,
    });
    const res = await startVoice(token, profileId);
    expect(res.statusCode).toBe(429);
    expect(res.json().error.code).toBe('daily_limit_reached');
  });

  it('marks the session failed and reports honestly when the provider fails', async () => {
    const failing: VoiceSessionProvider = {
      id: 'openai',
      createSession: async () => {
        throw new ProviderError('openai', 'unavailable', 'down');
      },
    };
    const local = await createTestApp({ voiceProvider: failing });
    try {
      const { token, profileId } = await onboardedUser(local.app);
      const res = await local.app.inject({
        method: 'POST',
        url: '/v1/voice/sessions',
        headers: auth(token),
        payload: { profileId },
      });
      expect(res.statusCode).toBe(503);
      expect(res.json().error.code).toBe('provider_unavailable');
      const rows = await local.handle.db
        .select({ status: conversationSessions.status })
        .from(conversationSessions)
        .where(eq(conversationSessions.profileId, profileId));
      expect(rows).toEqual([{ status: 'failed' }]);
    } finally {
      await local.app.close();
      await local.handle.close();
    }
  });

  it('stores transcripts only when the learner opted in', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const { sessionId } = (await startVoice(token, profileId)).json();
    const turns = {
      turns: [{ role: 'user', text: 'Hello', occurredAt: t.clock.now.toISOString() }],
    };
    const off = await t.app.inject({
      method: 'POST',
      url: `/v1/voice/sessions/${sessionId}/transcript`,
      headers: auth(token),
      payload: turns,
    });
    expect(off.json()).toEqual({ stored: 0 });
    await t.app.inject({
      method: 'PATCH',
      url: `/v1/profiles/${profileId}/settings`,
      headers: auth(token),
      payload: { keepTranscripts: true },
    });
    const on = await t.app.inject({
      method: 'POST',
      url: `/v1/voice/sessions/${sessionId}/transcript`,
      headers: auth(token),
      payload: turns,
    });
    expect(on.json()).toEqual({ stored: 1 });
    await endVoice(token, sessionId);
  });
});

describe('tenant isolation (SPEC §116)', () => {
  it('prevents a user from using or reading another user’s profile and session', async () => {
    const a = await onboardedUser(t.app);
    const b = await onboardedUser(t.app);
    const aSession = (await startVoice(a.token, a.profileId)).json().sessionId;

    expect((await startVoice(b.token, a.profileId)).statusCode).toBe(404);
    expect((await endVoice(b.token, aSession)).statusCode).toBe(404);
    const quota = await t.app.inject({
      method: 'GET',
      url: `/v1/quota?profileId=${a.profileId}`,
      headers: auth(b.token),
    });
    expect(quota.statusCode).toBe(404);
    const patch = await t.app.inject({
      method: 'PATCH',
      url: `/v1/profiles/${a.profileId}/settings`,
      headers: auth(b.token),
      payload: { keepTranscripts: true },
    });
    expect(patch.statusCode).toBe(404);
    const text = await t.app.inject({
      method: 'POST',
      url: '/v1/text/messages',
      headers: auth(b.token),
      payload: { profileId: b.profileId, sessionId: aSession, message: 'hi' },
    });
    expect(text.statusCode).toBe(404);
    await endVoice(a.token, aSession);
  });

  it('rejects malformed ids without leaking errors', async () => {
    const a = await onboardedUser(t.app);
    const res = await startVoice(a.token, "1' or '1'='1");
    expect(res.statusCode).toBe(404);
  });
});

describe('text fallback', () => {
  it('returns a clearly marked simulated reply and counts the message', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/text/messages',
      headers: auth(token),
      payload: { profileId, message: 'I goed to the market', history: [] },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().reply.startsWith('[SIMULATION]')).toBe(true);
    const quota = await t.app.inject({
      method: 'GET',
      url: `/v1/quota?profileId=${profileId}`,
      headers: auth(token),
    });
    expect(quota.json().textMessagesUsedToday).toBe(1);
  });
});

describe('feature flags', () => {
  it('allows teen onboarding only once the flag is enabled', async () => {
    await t.handle.db
      .update(featureFlags)
      .set({ enabled: true })
      .where(eq(featureFlags.key, 'age.teen'));
    try {
      const token = await signUp(t.app);
      const res = await t.app.inject({
        method: 'POST',
        url: '/v1/onboarding',
        headers: auth(token),
        payload: { ...ONBOARDING, ageBand: 'teen' },
      });
      expect(res.statusCode).toBe(200);
    } finally {
      await t.handle.db
        .update(featureFlags)
        .set({ enabled: false })
        .where(eq(featureFlags.key, 'age.teen'));
    }
  });
});

describe('interface language', () => {
  it('follows the device by default and remembers a chosen language', async () => {
    const token = await signUp(t.app);
    const me = () => t.app.inject({ method: 'GET', url: '/v1/me', headers: auth(token) });
    expect((await me()).json().uiLanguage).toBeNull();

    const set = (uiLanguage: unknown) =>
      t.app.inject({
        method: 'PUT',
        url: '/v1/me/ui-language',
        headers: auth(token),
        payload: { uiLanguage },
      });
    expect((await set('fr')).statusCode).toBe(200);
    expect((await me()).json().uiLanguage).toBe('fr');

    // Onboarding afterwards keeps the chosen language.
    await t.app.inject({
      method: 'POST',
      url: '/v1/onboarding',
      headers: auth(token),
      payload: ONBOARDING,
    });
    expect((await me()).json()).toMatchObject({ uiLanguage: 'fr', lastProduct: 'speak' });

    expect((await set('de')).statusCode).toBe(400);
    expect((await set(null)).statusCode).toBe(200);
    expect((await me()).json().uiLanguage).toBeNull();
  });
});

describe('account deletion', () => {
  it('deletes the user, tenant, profiles and sessions', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const { sessionId } = (await startVoice(token, profileId)).json();
    await endVoice(token, sessionId);

    const bad = await t.app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers: auth(token),
      payload: {},
    });
    expect(bad.statusCode).toBe(400);

    const res = await t.app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers: auth(token),
      payload: { confirm: 'DELETE' },
    });
    expect(res.statusCode).toBe(204);
    const profiles = await t.handle.db
      .select()
      .from(learningProfiles)
      .where(eq(learningProfiles.id, profileId));
    expect(profiles).toHaveLength(0);
    const sessions = await t.handle.db
      .select()
      .from(conversationSessions)
      .where(eq(conversationSessions.id, sessionId));
    expect(sessions).toHaveLength(0);
    const me = await t.app.inject({ method: 'GET', url: '/v1/me', headers: auth(token) });
    expect(me.statusCode).toBe(401);
  });
});
