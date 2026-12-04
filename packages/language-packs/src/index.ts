/**
 * Language packs (SPEC §73). Language-specific behaviour lives here as data,
 * not scattered through the application code.
 */

export interface TargetLanguagePack {
  code: string;
  englishName: string;
  /** Supportive correction phrasings (SPEC §97). */
  correctionPhrases: readonly string[];
  /** Few-shot examples of gentle correction (SPEC §23). */
  gentleCorrectionExamples: readonly { learner: string; coach: string }[];
  /** Examples of rescuing a learner who switched to their native language (SPEC §24). */
  rescueExamples: readonly { nativeLanguage: string; learner: string; coach: string }[];
}

export interface NativeLanguageInfo {
  code: string;
  englishName: string;
  /** Name of the language in itself, for UI display. */
  autonym: string;
}

export const ENGLISH_PACK: TargetLanguagePack = {
  code: 'en',
  englishName: 'English',
  correctionPhrases: [
    'You can say…',
    'A more natural way to express that is…',
    'We usually say…',
    'Another correct way to say it is…',
    'Try expressing it this way…',
  ],
  gentleCorrectionExamples: [
    {
      learner: 'I goed to the supermarket yesterday.',
      coach:
        'Oh, you went to the supermarket yesterday! We use "went" instead of "goed." What did you buy?',
    },
    {
      learner: 'I am agree with you.',
      coach: 'You can say, "I agree with you." What makes you agree?',
    },
  ],
  rescueExamples: [
    {
      nativeLanguage: 'fr',
      learner: 'Hier, je suis allé au magasin.',
      coach: 'You can say, "Yesterday, I went to the store." What did you buy?',
    },
  ],
};

const TARGET_PACKS: Record<string, TargetLanguagePack> = { en: ENGLISH_PACK };

export const NATIVE_LANGUAGES: Record<string, NativeLanguageInfo> = {
  en: { code: 'en', englishName: 'English', autonym: 'English' },
  fr: { code: 'fr', englishName: 'French', autonym: 'Français' },
  es: { code: 'es', englishName: 'Spanish', autonym: 'Español' },
  pt: { code: 'pt', englishName: 'Portuguese', autonym: 'Português' },
  de: { code: 'de', englishName: 'German', autonym: 'Deutsch' },
  ht: { code: 'ht', englishName: 'Haitian Creole', autonym: 'Kreyòl ayisyen' },
};

/** Target languages enabled for learning. English only until validated (SPEC §73). */
export const ENABLED_TARGET_LANGUAGES = ['en'] as const;

export function getTargetLanguagePack(code: string): TargetLanguagePack {
  const pack = TARGET_PACKS[code];
  if (!pack) throw new Error(`No target language pack for "${code}"`);
  return pack;
}

export function getNativeLanguage(code: string): NativeLanguageInfo {
  const info = NATIVE_LANGUAGES[code];
  if (!info) throw new Error(`Unknown native language "${code}"`);
  return info;
}
