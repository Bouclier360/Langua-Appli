import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import type { QuotaStatus } from '@lingualife/shared';
import { Banner, Body, Button, Screen, Title, styles } from '../src/components/ui';
import { api } from '../src/lib/api';
import { authClient } from '../src/lib/auth-client';
import { useMe } from '../src/lib/me-context';
import { useI18n } from '../src/i18n';

/** Home: session gate, then the product selector (only Speak is enabled in Phase 1). */
export default function Home() {
  const session = authClient.useSession();
  const { me, loading, error, refresh } = useMe();
  const { t } = useI18n();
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
        <Button label={t('common.tryAgain')} onPress={() => void refresh()} />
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
      <Title>{t('home.hi', { name: profile.displayName })}</Title>
      <Body muted>{t('home.tagline')}</Body>

      <View style={styles.card}>
        <Text style={{ fontSize: 20, fontWeight: '700' }}>{t('home.companionTitle')}</Text>
        <Body>{t('home.companionBody')}</Body>
        <Button
          label={t('home.startCompanion')}
          onPress={() => openSpeak('/talk?mode=companion')}
          disabled={minutesLeft === 0}
        />
        <Button
          label={t('home.myTopics')}
          variant="secondary"
          onPress={() => router.push('/topics')}
        />
      </View>

      <View style={styles.card}>
        <Text style={{ fontSize: 20, fontWeight: '700' }}>{t('home.speakTitle')}</Text>
        <Body>{t('home.speakBody')}</Body>
        {minutesLeft !== null ? (
          <Body muted>
            {minutesLeft > 0
              ? t('home.minutesLeft', { minutes: minutesLeft })
              : t('home.noMinutesLeft')}
          </Body>
        ) : null}
        <Button
          label={t('home.startTalking')}
          onPress={() => openSpeak('/talk')}
          disabled={minutesLeft === 0}
        />
        <Button
          label={t('home.practiseText')}
          variant="secondary"
          onPress={() => openSpeak('/text')}
        />
      </View>

      <Button
        label={t('home.settings')}
        variant="secondary"
        onPress={() => router.push('/settings')}
      />
    </Screen>
  );
}
