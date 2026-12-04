import { describe, expect, it, vi } from 'vitest';
import { OpenAIModerationProvider, screenKeywords, SimulationModerator } from './moderation';

describe('screenKeywords', () => {
  it('blocks obvious unsafe topics in English and French, ignoring accents and case', () => {
    expect(screenKeywords('Histoires ÉROTIQUES')).toEqual(['sexual']);
    expect(screenKeywords('How to make a bomb')).toEqual(['weapons']);
    expect(screenKeywords('comment tuer quelqu’un')).toEqual(['violence']);
  });

  it('accepts ordinary subjects', () => {
    for (const ok of [
      'My job interview at a hospital',
      'Cooking Haitian food',
      'Football and the World Cup',
      'Customer service phone calls',
      'Voyager au Canada',
      'My skills for a sales job',
    ]) {
      expect(screenKeywords(ok)).toEqual([]);
    }
  });
});

describe('OpenAIModerationProvider', () => {
  const okResponse = (flagged: boolean, categories: Record<string, boolean>) =>
    new Response(JSON.stringify({ results: [{ flagged, categories }] }), { status: 200 });

  it('rejects with keywords before calling the provider', async () => {
    const fetchImpl = vi.fn();
    const m = new OpenAIModerationProvider({ apiKey: 'k', fetchImpl: fetchImpl as never });
    const r = await m.check('porn', 'id');
    expect(r).toMatchObject({ allowed: false, decidedBy: 'keywords' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('maps flagged provider categories', async () => {
    const fetchImpl = vi.fn(async () =>
      okResponse(true, { 'violence/graphic': true, hate: false }),
    );
    const m = new OpenAIModerationProvider({ apiKey: 'k', fetchImpl: fetchImpl as never });
    const r = await m.check('a subtle unsafe topic', 'id');
    expect(r).toEqual({
      allowed: false,
      categories: ['violence'],
      decidedBy: 'openai:omni-moderation-latest',
    });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/moderations');
    expect(JSON.parse(String(init.body))).toEqual({
      model: 'omni-moderation-latest',
      input: 'a subtle unsafe topic',
    });
  });

  it('allows clean topics and fails closed without a key', async () => {
    const m = new OpenAIModerationProvider({
      apiKey: 'k',
      fetchImpl: (async () => okResponse(false, {})) as never,
    });
    expect((await m.check('Gardening', 'id')).allowed).toBe(true);
    const noKey = new OpenAIModerationProvider({ apiKey: undefined });
    await expect(noKey.check('Gardening', 'id')).rejects.toMatchObject({ kind: 'not_configured' });
  });

  it('simulation uses keywords only', async () => {
    expect((await new SimulationModerator().check('nude photos')).allowed).toBe(false);
    expect((await new SimulationModerator().check('Gardening')).allowed).toBe(true);
  });
});
