import { describe, expect, it } from 'vitest';
import {
  formatClock,
  initialTrackerState,
  reduceRealtimeEvent,
  usageReport,
  type VoiceTrackerState,
} from './realtime-events';

const apply = (state: VoiceTrackerState, event: object, now: number) =>
  reduceRealtimeEvent(state, JSON.stringify(event), now);

describe('reduceRealtimeEvent', () => {
  it('measures end-of-speech to first-audio latency', () => {
    let s = initialTrackerState();
    s = apply(s, { type: 'input_audio_buffer.speech_started' }, 1000);
    expect(s.userSpeaking).toBe(true);
    s = apply(s, { type: 'input_audio_buffer.speech_stopped' }, 2000);
    s = apply(s, { type: 'output_audio_buffer.started' }, 2750);
    expect(s.latencySamplesMs).toEqual([750]);
    expect(s.aiSpeaking).toBe(true);
    // A second audio start without new user speech does not add a sample.
    s = apply(s, { type: 'output_audio_buffer.started' }, 3000);
    expect(s.latencySamplesMs).toEqual([750]);
    s = apply(s, { type: 'output_audio_buffer.stopped' }, 4000);
    expect(s.aiSpeaking).toBe(false);
  });

  it('builds subtitles and finalized turns', () => {
    let s = initialTrackerState();
    s = apply(
      s,
      {
        type: 'conversation.item.input_audio_transcription.completed',
        transcript: ' I goed home ',
      },
      1,
    );
    s = apply(s, { type: 'response.output_audio_transcript.delta', delta: 'Oh, you ' }, 2);
    s = apply(s, { type: 'response.output_audio_transcript.delta', delta: 'went home?' }, 3);
    expect(s.liveAssistantText).toBe('Oh, you went home?');
    s = apply(
      s,
      { type: 'response.output_audio_transcript.done', transcript: 'Oh, you went home?' },
      4,
    );
    expect(s.turns.map((t) => [t.role, t.text])).toEqual([
      ['user', 'I goed home'],
      ['assistant', 'Oh, you went home?'],
    ]);
  });

  it('sums usage without double-counting cached tokens', () => {
    let s = initialTrackerState();
    const done = {
      type: 'response.done',
      response: {
        usage: {
          input_token_details: {
            audio_tokens: 1000,
            text_tokens: 500,
            cached_tokens: 300,
            cached_tokens_details: { audio_tokens: 200, text_tokens: 100 },
          },
          output_token_details: { audio_tokens: 800, text_tokens: 50 },
        },
      },
    };
    s = apply(s, done, 1);
    s = apply(s, done, 2);
    expect(usageReport(s)).toEqual([
      { unit: 'audio_input_tokens', quantity: 1600 },
      { unit: 'audio_output_tokens', quantity: 1600 },
      { unit: 'text_input_tokens', quantity: 800 },
      { unit: 'text_output_tokens', quantity: 100 },
      { unit: 'cached_input_tokens', quantity: 600 },
    ]);
  });

  it('ignores malformed and unknown events', () => {
    const s = initialTrackerState();
    expect(reduceRealtimeEvent(s, 'not json', 1)).toBe(s);
    expect(apply(s, { type: 'session.updated' }, 1)).toBe(s);
    expect(
      apply(
        s,
        {
          type: 'response.done',
          response: { usage: { input_token_details: { audio_tokens: -5 } } },
        },
        1,
      ).usage.audio_input_tokens,
    ).toBe(0);
  });

  it('flags a voice request to end the conversation', () => {
    let s = initialTrackerState();
    s = apply(s, { type: 'response.function_call_arguments.done', name: 'other_tool' }, 1);
    expect(s.endRequested).toBe(false);
    s = apply(
      s,
      { type: 'response.function_call_arguments.done', name: 'end_conversation', arguments: '{}' },
      2,
    );
    expect(s.endRequested).toBe(true);
  });

  it('records provider errors', () => {
    const s = apply(initialTrackerState(), { type: 'error', error: { message: 'boom' } }, 1);
    expect(s.lastError).toBe('boom');
  });
});

describe('formatClock', () => {
  it('formats minutes and seconds', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65.9)).toBe('1:05');
    expect(formatClock(1200)).toBe('20:00');
  });
});
