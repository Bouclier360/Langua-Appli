import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import type { QuotaStatus } from '@lingualife/shared';
import { Banner, Body, Button, Screen, Title, styles } from '../src/components/ui';
import { api } from '../src/lib/api';
import { authClient } from '../src/lib/auth-client';
import { useMe } from '../src/lib/me-context';

/** Home: session gate, then the product selector (only Speak is enabled in Phase 1). */
export default function Home() {
  const session = authClient.useSession();
  const { me, loading, error, refresh } = useMe();
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const profile = me?.profiles[0];

  useFocusEffect(
    useCallback(() => {
      if (!profile) return;
      api.quota(profile.id).then(setQuota, () => setQuota(null));
    }, [profile]),
  );

  if (session.isPending || loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!session.data) return <Redirect href="/sign-in" />;
  if (error && !me) {
    return (
      <Screen>
        <Banner tone="error">{error}</Banner>
        <Button label="Try again" onPress={() => void refresh()} />
      </Screen>
    );
  }
  if (me && !me.onboarded) return <Redirect href="/onboarding" />;
  if (!profile) return null;

  const minutesLeft = quota
    ? Math.max(0, Math.floor((quota.voiceSecondsDailyLimit - quota.voiceSecondsUsedToday) / 60))
    : null;

  const openSpeak = (href: '/talk' | '/text' | '/talk?mode=companion') => {
    api.setLastProduct('speak').catch(() => undefined);
    router.push(href);
  };

  return (
    <Screen>
      <Title>Hi {profile.displayName}!</Title>
      <Body muted>Talk. Learn. Master.</Body>

      <View style={styles.card}>
        <Text style={{ fontSize: 20, fontWeight: '700' }}>Companion mode</Text>
        <Body>
          Busy working or driving? One tap and your partner starts talking with you, hands-free. Say
          “stop” to end.
        </Body>
        <Button
          label="Start companion"
          onPress={() => openSpeak('/talk?mode=companion')}
          disabled={minutesLeft === 0}
        />
        <Button label="My topics" variant="secondary" onPress={() => router.push('/topics')} />
      </View>

      <View style={styles.card}>
        <Text style={{ fontSize: 20, fontWeight: '700' }}>LinguaLife Speak</Text>
        <Body>Practise speaking English with a patient AI partner. Mistakes are welcome.</Body>
        {minutesLeft !== null ? (
          <Body muted>
            {minutesLeft > 0
              ? `${minutesLeft} min of voice practice left today`
              : "Today's voice practice is used up. Text practice is still available."}
          </Body>
        ) : null}
        <Button
          label="Start talking"
          onPress={() => openSpeak('/talk')}
          disabled={minutesLeft === 0}
        />
        <Button label="Practise by text" variant="secondary" onPress={() => openSpeak('/text')} />
      </View>

      <Button label="Settings" variant="secondary" onPress={() => router.push('/settings')} />
    </Screen>
  );
}
