import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import type { CorrectionMode, UpdateProfileSettings } from '@lingualife/shared';
import { LanguagePicker } from '../src/components/LanguagePicker';
import { Banner, Body, Button, Choice, Screen, Title, Toggle } from '../src/components/ui';
import { useI18n } from '../src/i18n';
import { api, friendlyError } from '../src/lib/api';
import { authClient } from '../src/lib/auth-client';
import { useMe } from '../src/lib/me-context';

const CORRECTION_MODES = ['conversation_only', 'gentle', 'balanced', 'intensive'] as const;
const SPEEDS = [
  { value: '0.8', key: 'settings.speed.slow' },
  { value: '1', key: 'settings.speed.normal' },
  { value: '1.15', key: 'settings.speed.fast' },
] as const;
type Speed = (typeof SPEEDS)[number]['value'];

export default function Settings() {
  const { me, refresh } = useMe();
  const { t } = useI18n();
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
      setError(friendlyError(err, t));
    }
  };

  const signOut = async () => {
    await authClient.signOut();
    await refresh();
    router.replace('/sign-in');
  };

  const deleteAccount = () =>
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api.deleteAccount();
            await signOut();
          } catch (err) {
            setError(friendlyError(err, t));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <Screen>
      <Title>{t('settings.title')}</Title>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <LanguagePicker />
      <Choice<CorrectionMode>
        label={t('settings.correction')}
        options={CORRECTION_MODES.map((m) => ({ value: m, label: t(`settings.correction.${m}`) }))}
        value={s.correctionMode}
        onChange={(v) => void update({ correctionMode: v })}
      />
      <Choice<Speed>
        label={t('settings.speed')}
        options={SPEEDS.map((o) => ({ value: o.value, label: t(o.key) }))}
        value={SPEEDS.find((o) => Number(o.value) === s.speakingSpeed)?.value ?? null}
        onChange={(v) => void update({ speakingSpeed: Number(v) })}
      />
      <Toggle
        label={t('settings.subtitles')}
        value={s.subtitlesEnabled}
        onChange={(v) => void update({ subtitlesEnabled: v })}
      />
      <Toggle
        label={t('settings.transcripts')}
        value={s.keepTranscripts}
        onChange={(v) => void update({ keepTranscripts: v })}
      />
      <Body muted>{t('settings.privacy')}</Body>
      <Button label={t('settings.signOut')} variant="secondary" onPress={() => void signOut()} />
      <Button
        label={t('settings.delete')}
        variant="danger"
        onPress={deleteAccount}
        loading={busy}
      />
    </Screen>
  );
}
