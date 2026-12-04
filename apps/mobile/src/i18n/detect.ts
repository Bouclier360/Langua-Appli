import type { UiLanguage } from '@lingualife/shared';

/** Regions where French is an official or main language (used when the device language is neither French nor English). */
const FRENCH_SPEAKING_REGIONS = new Set([
  'FR',
  'BE',
  'CH',
  'LU',
  'MC',
  'HT',
  'SN',
  'CI',
  'ML',
  'BF',
  'NE',
  'GN',
  'BJ',
  'TG',
  'CM',
  'GA',
  'CG',
  'CD',
  'CF',
  'TD',
  'MG',
  'DJ',
  'KM',
  'RW',
  'BI',
  'SC',
  'VU',
  'NC',
  'PF',
  'GP',
  'MQ',
  'GF',
  'RE',
  'YT',
  'PM',
  'BL',
  'MF',
  'WF',
]);

/** Minimal shape of expo-localization's `Locale`, so this stays testable in Node. */
export interface DeviceLocale {
  languageCode: string | null;
  regionCode: string | null;
}

/**
 * Picks the interface language from the device settings, in order of the user's preferred
 * languages: French or English if the user has one of them; otherwise the region decides
 * (French in French-speaking regions, e.g. a Kreyòl-language phone in Haiti); else English.
 */
export function detectUiLanguage(locales: readonly DeviceLocale[]): UiLanguage {
  for (const l of locales) {
    const code = l.languageCode?.toLowerCase();
    if (code === 'fr') return 'fr';
    if (code === 'en') return 'en';
  }
  const region = locales[0]?.regionCode?.toUpperCase();
  return region && FRENCH_SPEAKING_REGIONS.has(region) ? 'fr' : 'en';
}

/** Replaces `{name}` placeholders. */
export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
