import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MeProvider } from '../src/lib/me-context';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <MeProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShadowVisible: false }}>
          <Stack.Screen name="index" options={{ title: 'LinguaLife' }} />
          <Stack.Screen name="sign-in" options={{ title: 'Welcome', headerBackVisible: false }} />
          <Stack.Screen
            name="onboarding"
            options={{ title: 'Get started', headerBackVisible: false }}
          />
          <Stack.Screen name="talk" options={{ title: 'Speak', gestureEnabled: false }} />
          <Stack.Screen name="text" options={{ title: 'Text practice' }} />
          <Stack.Screen name="topics" options={{ title: 'My topics' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        </Stack>
      </MeProvider>
    </SafeAreaProvider>
  );
}
