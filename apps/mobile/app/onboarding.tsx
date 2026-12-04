import { useState } from 'react';
import { router } from 'expo-router';
import type { CefrLevel, LanguageCode } from '@lingualife/shared';
import { Banner, Body, Button, Choice, Field, Screen, Title, Toggle } from '../src/components/ui';
import { api, friendlyError } from '../src/lib/api';
import { useMe } from '../src/lib/me-context';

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
  { value: 'pre_a1', label: 'Total beginner' },
  { value: 'a1', label: 'A1' },
  { value: 'a2', label: 'A2' },
  { value: 'b1', label: 'B1' },
  { value: 'b2', label: 'B2' },
  { value: 'c1', label: 'C1+' },
];
const GOALS = [
  { value: 'practice_speaking', label: 'Speak with confidence' },
  { value: 'professional_english', label: 'English for work' },
  { value: 'learn_language', label: 'Learn the language' },
] as const;
type Goal = (typeof GOALS)[number]['value'];

export default function Onboarding() {
  const { me, refresh } = useMe();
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
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>Let's set up your practice</Title>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Field
        label="What should your partner call you?"
        value={displayName}
        onChangeText={setDisplayName}
      />
      <Choice
        label="Your native language"
        options={LANGUAGES}
        value={nativeLanguage}
        onChange={setNativeLanguage}
      />
      <Choice
        label="Your English level (a guess is fine)"
        options={LEVELS}
        value={level}
        onChange={setLevel}
      />
      <Choice label="Your goal" options={GOALS} value={goal} onChange={setGoal} />

      <Toggle label="I am 18 years old or older." value={isAdult} onChange={setIsAdult} />
      <Body muted>
        LinguaLife is currently available for adults only. Teen and child experiences will come
        later with parental controls.
      </Body>
      <Toggle
        label="I accept the Terms of Use and the Privacy Policy."
        value={terms}
        onChange={setTerms}
      />
      <Toggle
        label="I agree that my voice and messages are processed by AI providers to run my conversations. Recordings are not kept, and transcripts are off unless I turn them on."
        value={aiConsent}
        onChange={setAiConsent}
      />
      <Body muted>
        You are talking with an AI, not a human. It can make mistakes and does not give medical,
        legal or financial advice.
      </Body>
      <Button
        label="Continue"
        onPress={() => void submit()}
        loading={busy}
        disabled={!displayName.trim() || !isAdult || !terms || !aiConsent}
      />
    </Screen>
  );
}
