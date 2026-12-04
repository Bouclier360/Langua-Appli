import { useState } from 'react';
import { router } from 'expo-router';
import type { CefrLevel, LanguageCode } from '@lingualife/shared';
import { Banner, Body, Button, Choice, Field, Screen, Title, Toggle } from '../src/components/ui';
import { api, friendlyError } from '../src/lib/api';
import { useMe } from '../src/lib/me-context';
import { useI18n } from '../src/i18n';

/** Version of the legal texts shown here; must match the API's CONSENT_VERSION. */
const CONSENT_VERSION = '2026-12';

const LANGUAGES: { value: LanguageCode; label: string }[] = [
  { value: 'fr', label: 'Français' },
  { value: 'ht', label: 'Kreyòl' },
  { value: 'es', label: 'Español' },
  { value: 'pt', label: 'Português' },
  { value: 'de', label: 'Deutsch' },
  { value: 'en', label: 'English' },
];
const LEVELS: { value: CefrLevel; label: string }[] = [
  { value: 'pre_a1', label: '' }, // label set from translations
  { value: 'a1', label: 'A1' },
  { value: 'a2', label: 'A2' },
  { value: 'b1', label: 'B1' },
  { value: 'b2', label: 'B2' },
  { value: 'c1', label: 'C1+' },
];
const GOALS = ['practice_speaking', 'professional_english', 'learn_language'] as const;
type Goal = (typeof GOALS)[number];

export default function Onboarding() {
  const { me, refresh } = useMe();
  const { t } = useI18n();
  const levels = LEVELS.map((l) =>
    l.value === 'pre_a1' ? { ...l, label: t('onb.level.pre_a1') } : l,
  );
  const goals = GOALS.map((g) => ({ value: g, label: t(`onb.goal.${g}`) }));
  const [displayName, setDisplayName] = useState(me?.user.name ?? '');
  const [isAdult, setIsAdult] = useState(false);
  const [nativeLanguage, setNativeLanguage] = useState<LanguageCode>('fr');
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const [goal, setGoal] = useState<Goal>('practice_speaking');
  const [terms, setTerms] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.onboard({
        displayName: displayName.trim(),
        ageBand: 'adult',
        nativeLanguage,
        ...(level ? { selfReportedLevel: level } : {}),
        goal,
        consents: [
          { type: 'terms', version: CONSENT_VERSION },
          { type: 'privacy', version: CONSENT_VERSION },
          { type: 'ai_processing', version: CONSENT_VERSION },
        ],
      });
      await refresh();
      router.replace('/');
    } catch (err) {
      setError(friendlyError(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>{t('onb.title')}</Title>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Field label={t('onb.name')} value={displayName} onChangeText={setDisplayName} />
      <Choice
        label={t('onb.native')}
        options={LANGUAGES}
        value={nativeLanguage}
        onChange={setNativeLanguage}
      />
      <Choice label={t('onb.level')} options={levels} value={level} onChange={setLevel} />
      <Choice label={t('onb.goal')} options={goals} value={goal} onChange={setGoal} />

      <Toggle label={t('onb.adult')} value={isAdult} onChange={setIsAdult} />
      <Body muted>{t('onb.adultNote')}</Body>
      <Toggle label={t('onb.terms')} value={terms} onChange={setTerms} />
      <Toggle label={t('onb.ai')} value={aiConsent} onChange={setAiConsent} />
      <Body muted>{t('onb.aiNote')}</Body>
      <Button
        label={t('onb.continue')}
        onPress={() => void submit()}
        loading={busy}
        disabled={!displayName.trim() || !isAdult || !terms || !aiConsent}
      />
    </Screen>
  );
}
