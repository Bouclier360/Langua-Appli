import { useState } from 'react';
import { router } from 'expo-router';
import { Banner, Body, Button, Field, Screen, Title } from '../src/components/ui';
import { authClient } from '../src/lib/auth-client';
import { useMe } from '../src/lib/me-context';

export default function SignIn() {
  const { refresh } = useMe();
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
      setError(res.error.message ?? 'Could not sign you in.');
      return;
    }
    await refresh();
    router.replace('/');
  };

  return (
    <Screen>
      <Title>{mode === 'sign-up' ? 'Create your account' : 'Welcome back'}</Title>
      <Body muted>Speak naturally. Practise confidently. Learn with LinguaLife.</Body>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {mode === 'sign-up' ? (
        <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />
      ) : null}
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Field
        label="Password (10+ characters)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
      />
      <Button
        label={mode === 'sign-up' ? 'Create account' : 'Sign in'}
        onPress={() => void submit()}
        loading={busy}
        disabled={!email || password.length < 10}
      />
      <Button
        variant="secondary"
        label={mode === 'sign-up' ? 'I already have an account' : 'Create a new account'}
        onPress={() => setMode(mode === 'sign-up' ? 'sign-in' : 'sign-up')}
      />
    </Screen>
  );
}
