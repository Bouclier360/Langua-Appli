import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import type { CorrectionMode, UpdateProfileSettings } from '@lingualife/shared';
import { Banner, Body, Button, Choice, Screen, Title, Toggle } from '../src/components/ui';
import { api, friendlyError } from '../src/lib/api';
import { authClient } from '../src/lib/auth-client';
import { useMe } from '../src/lib/me-context';

const CORRECTION: { value: CorrectionMode; label: string }[] = [
  { value: 'conversation_only', label: 'Just talk' },
  { value: 'gentle', label: 'Gentle' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'intensive', label: 'Correct me a lot' },
];
const SPEEDS = [
  { value: '0.8', label: 'Slower' },
  { value: '1', label: 'Normal' },
  { value: '1.15', label: 'Faster' },
] as const;

export default function Settings() {
  const { me, refresh } = useMe();
  const profile = me?.profiles[0];
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const s = profile.settings;

  const update = async (patch: UpdateProfileSettings) => {
    setError(null);
    try {
      await api.updateSettings(profile.id, patch);
      await refresh();
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  const signOut = async () => {
    await authClient.signOut();
    await refresh();
    router.replace('/sign-in');
  };

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account, profile, settings and any saved transcripts.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await api.deleteAccount();
              await signOut();
            } catch (err) {
              setError(friendlyError(err));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <Screen>
      <Title>Settings</Title>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Choice
        label="How should your partner correct you?"
        options={CORRECTION}
        value={s.correctionMode}
        onChange={(v) => void update({ correctionMode: v })}
      />
      <Choice
        label="Speaking speed"
        options={SPEEDS}
        value={
          (SPEEDS.find((o) => Number(o.value) === s.speakingSpeed)?.value ?? null) as
            | (typeof SPEEDS)[number]['value']
            | null
        }
        onChange={(v) => void update({ speakingSpeed: Number(v) })}
      />
      <Toggle
        label="Show subtitles"
        value={s.subtitlesEnabled}
        onChange={(v) => void update({ subtitlesEnabled: v })}
      />
      <Toggle
        label="Keep text transcripts of my voice conversations"
        value={s.keepTranscripts}
        onChange={(v) => void update({ keepTranscripts: v })}
      />
      <Body muted>Audio is never stored. Transcripts are off by default.</Body>
      <Button label="Sign out" variant="secondary" onPress={() => void signOut()} />
      <Button label="Delete my account" variant="danger" onPress={deleteAccount} loading={busy} />
    </Screen>
  );
}
