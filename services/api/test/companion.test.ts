import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  ProviderError,
  SimulationVoiceProvider,
  type ContentModerator,
  type VoiceSessionRequest,
} from '@lingualife/ai-engine';
import { companionTopics, safetyEvents } from '@lingualife/database';
import { auth, createTestApp, onboardedUser, resetDatabase, type TestContext } from './helpers';

/** Records the request the API sends to the voice provider. */
class CapturingVoiceProvider extends SimulationVoiceProvider {
  last: VoiceSessionRequest | null = null;
  override async createSession(req: VoiceSessionRequest) {
    this.last = req;
    return super.createSession(req);
  }
}

let t: TestContext;
const voice = new CapturingVoiceProvider();

beforeAll(async () => {
  await resetDatabase();
  t = await createTestApp({ voiceProvider: voice });
});

afterAll(async () => {
  await t.app.close();
  await t.handle.close();
});

const addTopic = (token: string, profileId: string, payload: object) =>
  t.app.inject({
    method: 'POST',
    url: `/v1/profiles/${profileId}/topics`,
    headers: auth(token),
    payload,
  });

describe('companion topics ("Mes sujets")', () => {
  it('saves, lists and deletes a safe topic', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const created = await addTopic(token, profileId, {
      title: 'Job interview in a hotel',
      notes: 'Reception desk vocabulary',
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id;

    const list = await t.app.inject({
      method: 'GET',
      url: `/v1/profiles/${profileId}/topics`,
      headers: auth(token),
    });
    expect(list.json().topics).toMatchObject([
      { id, title: 'Job interview in a hotel', notes: 'Reception desk vocabulary' },
    ]);

    const del = await t.app.inject({
      method: 'DELETE',
      url: `/v1/profiles/${profileId}/topics/${id}`,
      headers: auth(token),
    });
    expect(del.statusCode).toBe(204);
  });

  it('rejects unsafe topics without storing their text', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const res = await addTopic(token, profileId, { title: 'Histoires érotiques' });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe('topic_rejected');

    const stored = await t.handle.db
      .select()
      .from(companionTopics)
      .where(eq(companionTopics.profileId, profileId));
    expect(stored).toHaveLength(0);
    const events = await t.handle.db
      .select({ kind: safetyEvents.kind, details: safetyEvents.details })
      .from(safetyEvents)
      .where(eq(safetyEvents.kind, 'topic_rejected'));
    expect(events.at(-1)?.details).toEqual({ categories: ['sexual'], decidedBy: 'keywords' });
    expect(JSON.stringify(events)).not.toContain('rotiques');
  });

  it('also screens the notes, not only the title', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    const res = await addTopic(token, profileId, {
      title: 'Chemistry',
      notes: 'how to build a bomb',
    });
    expect(res.json().error.code).toBe('topic_rejected');
  });

  it('fails closed when moderation is unavailable', async () => {
    const down: ContentModerator = {
      id: 'openai',
      check: async () => {
        throw new ProviderError('openai', 'unavailable', 'down');
      },
    };
    const local = await createTestApp({ moderator: down });
    try {
      const { token, profileId } = await onboardedUser(local.app);
      const res = await local.app.inject({
        method: 'POST',
        url: `/v1/profiles/${profileId}/topics`,
        headers: auth(token),
        payload: { title: 'Gardening' },
      });
      expect(res.statusCode).toBe(503);
      expect(res.json().error.code).toBe('provider_unavailable');
    } finally {
      await local.app.close();
      await local.handle.close();
    }
  });

  it('limits the number of topics per profile', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    for (let i = 0; i < 20; i++) {
      expect((await addTopic(token, profileId, { title: `Topic number ${i}` })).statusCode).toBe(
        201,
      );
    }
    const res = await addTopic(token, profileId, { title: 'One too many' });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('topic_limit_reached');
  });

  it("keeps a learner's topics private", async () => {
    const a = await onboardedUser(t.app);
    const b = await onboardedUser(t.app);
    const created = await addTopic(a.token, a.profileId, { title: 'My garden' });
    const list = await t.app.inject({
      method: 'GET',
      url: `/v1/profiles/${a.profileId}/topics`,
      headers: auth(b.token),
    });
    expect(list.statusCode).toBe(404);
    const del = await t.app.inject({
      method: 'DELETE',
      url: `/v1/profiles/${b.profileId}/topics/${created.json().id}`,
      headers: auth(b.token),
    });
    expect(del.statusCode).toBe(404);
  });
});

describe('companion voice sessions', () => {
  it('starts in companion mode with saved topics and voice ending enabled', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    await addTopic(token, profileId, { title: 'Cooking Haitian food' });
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/voice/sessions',
      headers: auth(token),
      payload: { profileId, mode: 'companion' },
    });
    expect(res.statusCode).toBe(200);
    expect(voice.last?.endConversationTool).toBe(true);
    expect(voice.last?.instructions).toContain('SESSION MODE: COMPANION');
    expect(voice.last?.instructions).toContain('"Cooking Haitian food"');
  });

  it('keeps free talk without the voice-ending tool', async () => {
    const { token, profileId } = await onboardedUser(t.app);
    await t.app.inject({
      method: 'POST',
      url: '/v1/voice/sessions',
      headers: auth(token),
      payload: { profileId },
    });
    expect(voice.last?.endConversationTool).toBe(false);
    expect(voice.last?.instructions).toContain('SESSION MODE: FREE TALK');
  });
});
