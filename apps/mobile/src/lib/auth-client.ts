import { createAuthClient } from 'better-auth/react';
import { expoClient } from '@better-auth/expo/client';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from './config';

/**
 * Better Auth client. The session cookie is stored in the device keychain/keystore via
 * expo-secure-store, never in plain AsyncStorage (SPEC §84).
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: 'lingualife',
      storagePrefix: 'lingualife',
      storage: SecureStore,
    }),
  ],
});
