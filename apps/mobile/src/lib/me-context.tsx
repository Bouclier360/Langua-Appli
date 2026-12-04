import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { MeResponse } from '@lingualife/shared';
import { api, friendlyError } from './api';
import { authClient } from './auth-client';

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

  const refresh = useCallback(async () => {
    if (!userId) {
      setMe(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setMe(await api.me());
      setError(null);
    } catch (err) {
      setError(friendlyError(err));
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
