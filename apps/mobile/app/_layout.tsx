import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider, useI18n } from '../src/i18n';
import { MeProvider } from '../src/lib/me-context';

function AppStack() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={{ headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ title: t('nav.home') }} />
      <Stack.Screen name="sign-in" options={{ title: t('nav.signIn'), headerBackVisible: false }} />
      <Stack.Screen
        name="onboarding"
        options={{ title: t('nav.onboarding'), headerBackVisible: false }}
      />
      <Stack.Screen name="talk" options={{ title: t('nav.speak'), gestureEnabled: false }} />
      <Stack.Screen name="text" options={{ title: t('nav.text') }} />
      <Stack.Screen name="topics" options={{ title: t('nav.topics') }} />
      <Stack.Screen name="settings" options={{ title: t('nav.settings') }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <MeProvider>
          <StatusBar style="dark" />
          <AppStack />
        </MeProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
