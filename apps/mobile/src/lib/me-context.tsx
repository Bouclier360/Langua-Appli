import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { MeResponse } from '@lingualife/shared';
import { api, friendlyError } from './api';
import { authClient } from './auth-client';
import { useI18n } from '../i18n';

interface MeState {
  me: MeResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const MeContext = createContext<MeState | null>(null);

/** Loads /v1/me whenever the auth session changes. */
export function MeProvider({ children }: { children: ReactNode }) {
  const session = authClient.useSession();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const userId = session.data?.user.id ?? null;
  const i18n = useI18n();
  // Read through a ref so a language change does not re-trigger the profile fetch.
  const i18nRef = useRef(i18n);
  i18nRef.current = i18n;

  const refresh = useCallback(async () => {
    if (!userId) {
      setMe(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await api.me();
      setMe(data);
      setError(null);
      // A language saved on the account follows the user to a new phone.
      const { choice, setChoice } = i18nRef.current;
      if (data.uiLanguage && data.uiLanguage !== choice) setChoice(data.uiLanguage);
    } catch (err) {
      setError(friendlyError(err, i18nRef.current.t));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (session.isPending) return;
    void refresh();
  }, [session.isPending, refresh]);

  return (
    <MeContext.Provider value={{ me, loading: loading || session.isPending, error, refresh }}>
      {children}
    </MeContext.Provider>
  );
}

export function useMe(): MeState {
  const ctx = useContext(MeContext);
  if (!ctx) throw new Error('useMe must be used inside MeProvider');
  return ctx;
}
