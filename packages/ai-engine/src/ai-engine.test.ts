import { describe, expect, it, vi } from 'vitest';
import { OpenAIRealtimeProvider } from './openai-realtime';
import { ProviderError, type VoiceSessionRequest } from './types';
import { estimateCostUsd } from './pricing';
import { SimulationChatProvider } from './simulation';

const req: VoiceSessionRequest = {
  model: 'gpt-realtime-2.1-mini',
  instructions: 'INSTRUCTIONS',
  voice: 'marin',
  speakingSpeed: 0.9,
  turnTaking: { patience: 'high' },
  credentialTtlSeconds: 120,
  safetyIdentifier: 'hash123',
};

describe('OpenAIRealtimeProvider', () => {
  it('adds the end_conversation function only when asked', () => {
    const p = new OpenAIRealtimeProvider({ apiKey: 'sk-test' });
    expect(p.buildClientSecretBody(req).session).not.toHaveProperty('tools');
    const body = p.buildClientSecretBody({ ...req, endConversationTool: true }) as {
      session: { tools: { name: string }[]; tool_choice: string };
    };
    expect(body.session.tools.map((t) => t.name)).toEqual(['end_conversation']);
    expect(body.session.tool_choice).toBe('auto');
  });

  it('fails clearly when no API key is configured', async () => {
    const p = new OpenAIRealtimeProvider({ apiKey: undefined });
    await expect(p.createSession(req)).rejects.toMatchObject({ kind: 'not_configured' });
  });

  it('sends trusted instructions, patient VAD and the safety identifier', async () => {
    const fetchImpl = vi.fn(
      async (_url: string | URL | Request, _init?: RequestInit) =>
        new Response(JSON.stringify({ value: 'ek_test', expires_at: 1_900_000_000 }), {
          status: 200,
        }),
    );
    const p = new OpenAIRealtimeProvider({
      apiKey: 'sk-test',
      fetchImpl: fetchImpl as typeof fetch,
    });
    const grant = await p.createSession(req);

    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toBe('https://api.openai.com/v1/realtime/client_secrets');
    const headers = init!.headers as Record<string, string>;
    expect(headers['OpenAI-Safety-Identifier']).toBe('hash123');
    const body = JSON.parse(String(init!.body));
    expect(body.session.instructions).toBe('INSTRUCTIONS');
    expect(body.session.audio.input.turn_detection).toMatchObject({
      type: 'semantic_vad',
      eagerness: 'low',
      interrupt_response: true,
    });
    expect(body.expires_after.seconds).toBe(120);

    expect(grant.transport).toEqual({
      kind: 'openai_webrtc',
      clientSecret: 'ek_test',
      sdpUrl: 'https://api.openai.com/v1/realtime/calls',
      model: 'gpt-realtime-2.1-mini',
    });
    // The permanent key must never be part of what goes back to the client.
    expect(JSON.stringify(grant)).not.toContain('sk-test');
  });

  it('maps provider HTTP errors to ProviderError without leaking the body', async () => {
    const fetchImpl = vi.fn(async () => new Response('secret details', { status: 503 }));
    const p = new OpenAIRealtimeProvider({ apiKey: 'sk', fetchImpl: fetchImpl as typeof fetch });
    const err = await p.createSession(req).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect((err as ProviderError).kind).toBe('unavailable');
    expect((err as ProviderError).message).not.toContain('secret details');
  });
});

describe('estimateCostUsd', () => {
  it('sums per-million prices and ignores units without a price', () => {
    const cost = estimateCostUsd(
      [
        { unit: 'audio_input_tokens', quantity: 1_000_000 },
        { unit: 'audio_output_tokens', quantity: 500_000 },
        { unit: 'voice_seconds', quantity: 999 },
      ],
      { audio_input_tokens: 10, audio_output_tokens: 20 },
    );
    expect(cost).toBe(20);
  });
});

describe('SimulationChatProvider', () => {
  it('marks every reply as simulated', async () => {
    const r = await new SimulationChatProvider().complete({
      model: 'x',
      system: 's',
      messages: [{ role: 'user', content: 'hello' }],
      maxTokens: 10,
      safetyIdentifier: 'id',
    });
    expect(r.text.startsWith('[SIMULATION]')).toBe(true);
  });
});
