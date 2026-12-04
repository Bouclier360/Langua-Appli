import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import type { UiLanguage } from '@lingualife/shared';
import { detectUiLanguage, interpolate } from './detect';
import { en, type MessageKey } from './en';
import { fr } from './fr';

const DICTIONARIES: Record<UiLanguage, Record<MessageKey, string>> = { en, fr };
const STORAGE_KEY = 'lingualife_ui_language';

export type TFunction = (key: MessageKey, vars?: Record<string, string | number>) => string;

interface I18nState {
  /** Language in use. */
  lang: UiLanguage;
  /** Explicit choice, or null when following the phone's language and region. */
  choice: UiLanguage | null;
  t: TFunction;
  /** Changes the language on this device (null = follow the phone). */
  setChoice: (choice: UiLanguage | null) => void;
}

const I18nContext = createContext<I18nState | null>(null);

function readStoredChoice(): UiLanguage | null {
  try {
    const v = SecureStore.getItem(STORAGE_KEY);
    return v === 'en' || v === 'fr' ? v : null;
  } catch {
    return null;
  }
}

/**
 * Interface language (French or English). Defaults to the phone's language and region;
 * the user can override it in Settings or on the sign-in screen. The choice is stored on
 * the device and, once signed in, on the account so it follows the user.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<UiLanguage | null>(readStoredChoice);
  const deviceLang = useMemo(() => detectUiLanguage(getLocales()), []);
  const lang = choice ?? deviceLang;

  const setChoice = useCallback((next: UiLanguage | null) => {
    setChoiceState(next);
    try {
      if (next) SecureStore.setItem(STORAGE_KEY, next);
      else void SecureStore.deleteItemAsync(STORAGE_KEY);
    } catch {
      /* storage unavailable: the choice still applies for this run */
    }
  }, []);

  const t = useCallback<TFunction>(
    (key, vars) => interpolate(DICTIONARIES[lang][key] ?? en[key], vars),
    [lang],
  );

  const value = useMemo(() => ({ lang, choice, t, setChoice }), [lang, choice, t, setChoice]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nState {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export type { MessageKey };
