import { useState } from 'react';
import { router } from 'expo-router';
import { Banner, Body, Button, Field, Screen, Title } from '../src/components/ui';
import { LanguagePicker } from '../src/components/LanguagePicker';
import { useI18n } from '../src/i18n';
import { api } from '../src/lib/api';
import { authClient } from '../src/lib/auth-client';
import { useMe } from '../src/lib/me-context';

export default function SignIn() {
  const { refresh } = useMe();
  const { t, choice } = useI18n();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-up');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res =
      mode === 'sign-up'
        ? await authClient.signUp.email({
            name: name.trim() || 'Learner',
            email: email.trim(),
            password,
          })
        : await authClient.signIn.email({ email: email.trim(), password });
    setBusy(false);
    if (res.error) {
      setError(t('signIn.failed'));
      return;
    }
    // A language picked before signing in is saved on the new account.
    if (choice) await api.setUiLanguage(choice).catch(() => undefined);
    await refresh();
    router.replace('/');
  };

  return (
    <Screen>
      <Title>{mode === 'sign-up' ? t('signIn.titleUp') : t('signIn.titleIn')}</Title>
      <Body muted>{t('signIn.tagline')}</Body>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {mode === 'sign-up' ? (
        <Field label={t('signIn.name')} value={name} onChangeText={setName} autoComplete="name" />
      ) : null}
      <Field
        label={t('signIn.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Field
        label={t('signIn.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
      />
      <Button
        label={mode === 'sign-up' ? t('signIn.create') : t('signIn.signIn')}
        onPress={() => void submit()}
        loading={busy}
        disabled={!email || password.length < 10}
      />
      <Button
        variant="secondary"
        label={mode === 'sign-up' ? t('signIn.haveAccount') : t('signIn.newAccount')}
        onPress={() => setMode(mode === 'sign-up' ? 'sign-in' : 'sign-up')}
      />
      <LanguagePicker />
    </Screen>
  );
}
