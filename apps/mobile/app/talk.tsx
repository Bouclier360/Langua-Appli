import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import type { EndVoiceSessionRequest, StartVoiceSessionResponse } from '@lingualife/shared';
import { Banner, Body, Button, Screen, colors, styles } from '../src/components/ui';
import { api, friendlyError } from '../src/lib/api';
import { useMe } from '../src/lib/me-context';
import { useI18n } from '../src/i18n';
import { connectOpenAIRealtime, type VoiceConnection } from '../src/voice/openai-webrtc';
import {
  formatClock,
  initialTrackerState,
  reduceRealtimeEvent,
  usageReport,
  type VoiceTrackerState,
} from '../src/voice/realtime-events';

type Phase = 'idle' | 'starting' | 'live' | 'ending' | 'ended';
type EndReason = EndVoiceSessionRequest['reason'];

/** After the AI says goodbye, wait this long at most for its audio to finish. */
const GOODBYE_GRACE_MS = 6_000;

/**
 * LinguaLife Speak — voice conversation (SPEC §97, Phase 1 goal).
 * The server decides the prompt, the time allowance and measures the duration; this screen
 * connects the microphone, shows what is happening, and enforces the time limit locally.
 *
 * `?mode=companion` is the one-tap companion mode for when the learner's hands and eyes are
 * busy (working, driving): it starts immediately, shows almost nothing, keeps the screen on,
 * and the learner can end it by voice ("stop", "bye").
 */
export default function Talk() {
  useKeepAwake();
  const { me } = useMe();
  const { t } = useI18n();
  // `end` is a stable callback; it reads the current language through this ref.
  const tRef = useRef(t);
  tRef.current = t;
  const profile = me?.profiles[0];
  const params = useLocalSearchParams<{ mode?: string }>();
  const companion = params.mode === 'companion';

  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<StartVoiceSessionResponse | null>(null);
  const [tracker, setTracker] = useState<VoiceTrackerState>(initialTrackerState);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [summary, setSummary] = useState<string | null>(null);

  const connRef = useRef<VoiceConnection | null>(null);
  const trackerRef = useRef(tracker);
  trackerRef.current = tracker;
  const sessionRef = useRef<StartVoiceSessionResponse | null>(null);
  const startedAtRef = useRef(0);
  const endingRef = useRef(false);
  const keepTranscriptsRef = useRef(false);
  keepTranscriptsRef.current = profile?.settings.keepTranscripts ?? false;

  const end = useCallback(async (reason: EndReason) => {
    const s = sessionRef.current;
    if (!s || endingRef.current) return;
    endingRef.current = true;
    setPhase('ending');
    connRef.current?.close();
    connRef.current = null;
    const t = trackerRef.current;
    try {
      const result = await api.endVoice(s.sessionId, {
        reason,
        usage: usageReport(t),
        latencySamples: t.latencySamplesMs.map((ms) => ({ endOfSpeechToFirstAudioMs: ms })),
      });
      if (keepTranscriptsRef.current && t.turns.length > 0) {
        for (let i = 0; i < t.turns.length; i += 50) {
          await api.appendTranscript(s.sessionId, { turns: t.turns.slice(i, i + 50) });
        }
      }
      const tr = tRef.current;
      setSummary(
        tr('talk.practised', { time: formatClock(result.durationSeconds) }) +
          (reason === 'time_limit' ? ` ${tr('talk.timeLimit')}` : ''),
      );
    } catch (err) {
      setSummary(tRef.current('talk.endedWithError', { error: friendlyError(err, tRef.current) }));
    } finally {
      setPhase('ended');
    }
  }, []);

  const start = async () => {
    if (!profile) return;
    setError(null);
    setSummary(null);
    setTracker(initialTrackerState());
    setElapsed(0);
    setMuted(false);
    endingRef.current = false;
    setPhase('starting');
    let s: StartVoiceSessionResponse;
    try {
      s = await api.startVoice({
        profileId: profile.id,
        mode: companion ? 'companion' : 'free_talk',
      });
    } catch (err) {
      setError(friendlyError(err, t));
      setPhase('idle');
      return;
    }
    sessionRef.current = s;
    setSession(s);
    startedAtRef.current = Date.now();

    if (s.transport.kind === 'simulation') {
      // Development only: no audio. Lets the full session lifecycle be exercised without keys.
      setPhase('live');
      return;
    }
    try {
      connRef.current = await connectOpenAIRealtime(s.transport, {
        onEvent: (raw) => setTracker((prev) => reduceRealtimeEvent(prev, raw, Date.now())),
        onStateChange: (state) => {
          if (state === 'failed' || state === 'disconnected') {
            if (!endingRef.current) {
              setError(t('talk.connectionLost'));
              void end('network_error');
            }
          }
        },
      });
      setPhase('live');
    } catch {
      setError(t('talk.connectFailed'));
      await end('error');
    }
  };

  // Timer + hard local stop at the server-granted maximum duration.
  useEffect(() => {
    if (phase !== 'live' || !session) return;
    const id = setInterval(() => {
      const secs = (Date.now() - startedAtRef.current) / 1000;
      setElapsed(secs);
      if (secs >= session.maxDurationSeconds) void end('time_limit');
    }, 500);
    return () => clearInterval(id);
  }, [phase, session, end]);

  // Leaving the app ends the session: no hidden background listening (SPEC §87).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && phase === 'live') void end('app_background');
    });
    return () => sub.remove();
  }, [phase, end]);

  // Leaving the screen ends the session too (`end` is stable, so this runs on unmount only).
  useEffect(() => () => void end('user_ended'), [end]);

  // Companion mode starts in one tap: the conversation begins as soon as the screen opens.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!companion || !profile || autoStartedRef.current) return;
    autoStartedRef.current = true;
    void start();
    // Runs once per screen: `start` is intentionally not a dependency.
  }, [companion, profile]);

  // The learner said goodbye: end once the AI has finished speaking (or after a short grace).
  useEffect(() => {
    if (!tracker.endRequested || phase !== 'live') return;
    if (!tracker.aiSpeaking) {
      void end('user_ended');
      return;
    }
    const id = setTimeout(() => void end('user_ended'), GOODBYE_GRACE_MS);
    return () => clearTimeout(id);
  }, [tracker.endRequested, tracker.aiSpeaking, phase, end]);

  useEffect(() => {
    if (tracker.lastError) setError(t('talk.providerError'));
  }, [tracker.lastError, t]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    connRef.current?.setMuted(next);
  };

  const remaining = session ? Math.max(0, session.maxDurationSeconds - elapsed) : 0;
  const status = tracker.userSpeaking
    ? t('talk.listening')
    : tracker.aiSpeaking
      ? t('talk.speaking')
      : muted
        ? t('talk.micOff')
        : t('talk.yourTurn');
  const lastUser = [...tracker.turns].reverse().find((t) => t.role === 'user');
  // No text to read in companion mode: the learner may be driving.
  const subtitles = !companion && (profile?.settings.subtitlesEnabled ?? true);

  return (
    <Screen>
      <Stack.Screen options={{ title: companion ? t('nav.companion') : t('nav.speak') }} />
      {session?.transport.kind === 'simulation' ? <Banner>{t('talk.simulation')}</Banner> : null}
      {error ? <Banner tone="error">{error}</Banner> : null}

      {companion && (phase === 'idle' || phase === 'starting') ? (
        <View style={{ gap: 12 }}>
          <Body>
            {phase === 'starting' ? t('talk.companionStarting') : t('talk.companionReady')}
          </Body>
          <Button
            label={t('talk.startCompanion')}
            onPress={() => void start()}
            loading={phase === 'starting'}
          />
        </View>
      ) : null}

      {!companion && (phase === 'idle' || phase === 'starting') ? (
        <View style={{ gap: 12 }}>
          <Body>{t('talk.intro')}</Body>
          <Body muted>{t('talk.aiNotice')}</Body>
          <Button
            label={t('talk.start')}
            onPress={() => void start()}
            loading={phase === 'starting'}
          />
          <Button
            label={t('talk.textInstead')}
            variant="secondary"
            onPress={() => router.replace('/text')}
          />
        </View>
      ) : null}

      {phase === 'live' || phase === 'ending' ? (
        <View style={{ gap: 16 }}>
          <View style={[styles.card, { alignItems: 'center' }]}>
            <View
              accessibilityLabel={status}
              style={{
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: tracker.userSpeaking
                  ? '#2E9E6A'
                  : tracker.aiSpeaking
                    ? colors.primary
                    : muted
                      ? colors.muted
                      : '#B8C3E8',
              }}
            />
            <Text style={{ fontSize: 18, fontWeight: '600' }} accessibilityLiveRegion="polite">
              {status}
            </Text>
            <Body muted>{t('talk.timeLeft', { time: formatClock(remaining) })}</Body>
          </View>

          {companion ? <Body muted>{t('talk.companionHint')}</Body> : null}

          {subtitles ? (
            <View style={styles.card}>
              {lastUser ? <Body muted>{t('talk.you', { text: lastUser.text })}</Body> : null}
              <Body>{tracker.liveAssistantText || '…'}</Body>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button
                label={muted ? t('talk.unmute') : t('talk.mute')}
                variant="secondary"
                onPress={toggleMute}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t('talk.stopAi')}
                variant="secondary"
                onPress={() => connRef.current?.interrupt()}
                disabled={!tracker.aiSpeaking}
              />
            </View>
          </View>
          <Button
            label={t('talk.end')}
            variant="danger"
            onPress={() => void end('user_ended')}
            loading={phase === 'ending'}
          />
        </View>
      ) : null}

      {phase === 'ended' ? (
        <View style={{ gap: 12 }}>
          <Body>{summary ?? t('talk.ended')}</Body>
          <Button label={t('talk.again')} onPress={() => void start()} />
          {session ? (
            <Button
              label={t('talk.report')}
              variant="secondary"
              onPress={() =>
                void api.report({ sessionId: session.sessionId, category: 'other' }).then(
                  () => setSummary(t('talk.reported')),
                  () => undefined,
                )
              }
            />
          ) : null}
          <Button label={t('talk.home')} variant="secondary" onPress={() => router.back()} />
        </View>
      ) : null}
    </Screen>
  );
}
