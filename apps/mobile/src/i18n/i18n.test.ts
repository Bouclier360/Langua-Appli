import { describe, expect, it } from 'vitest';
import { detectUiLanguage, interpolate } from './detect';
import { en } from './en';
import { fr } from './fr';

describe('detectUiLanguage', () => {
  const loc = (languageCode: string | null, regionCode: string | null) => ({
    languageCode,
    regionCode,
  });

  it('uses French or English when the phone is set to one of them', () => {
    expect(detectUiLanguage([loc('fr', 'CA')])).toBe('fr');
    expect(detectUiLanguage([loc('en', 'US')])).toBe('en');
    expect(detectUiLanguage([loc('en', 'FR')])).toBe('en');
  });

  it("follows the user's second preferred language when the first is neither", () => {
    expect(detectUiLanguage([loc('es', 'ES'), loc('fr', 'ES')])).toBe('fr');
  });

  it('falls back on the region: French in French-speaking regions, else English', () => {
    expect(detectUiLanguage([loc('ht', 'HT')])).toBe('fr');
    expect(detectUiLanguage([loc('wo', 'SN')])).toBe('fr');
    expect(detectUiLanguage([loc('es', 'MX')])).toBe('en');
    expect(detectUiLanguage([])).toBe('en');
  });
});

describe('dictionaries', () => {
  it('French has every English key, with the same placeholders, and no empty text', () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
    const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(fr[key].trim(), key).not.toBe('');
      expect(placeholders(fr[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it('interpolates placeholders', () => {
    expect(interpolate(fr['home.hi'], { name: 'Ana' })).toBe('Bonjour Ana !');
    expect(interpolate('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
});
