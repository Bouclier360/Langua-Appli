import { ProviderError } from './types';

/**
 * Content moderation for learner-provided topics ("Mes sujets").
 * Two layers, both server-side:
 *  1. a local keyword screen (free, instant, works offline, catches obvious cases in
 *     English and French);
 *  2. a provider moderation model (OpenAI `omni-moderation-latest`, free of charge),
 *     which catches what keywords miss.
 * The check fails CLOSED: if the provider cannot be reached, the topic is not accepted.
 */

export type ModerationCategory =
  | 'sexual'
  | 'violence'
  | 'self_harm'
  | 'hate'
  | 'harassment'
  | 'illicit'
  | 'weapons'
  | 'drugs';

export interface ModerationResult {
  allowed: boolean;
  categories: ModerationCategory[];
  /** Which layer decided, for audit (e.g. "keywords", "openai:omni-moderation-latest"). */
  decidedBy: string;
}

export interface ContentModerator {
  readonly id: string;
  check(text: string, safetyIdentifier: string, signal?: AbortSignal): Promise<ModerationResult>;
}

/** Lowercase, strip accents and punctuation so "Sexuél!" matches "sexuel". */
export function normalizeForScreening(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Word stems (matched at the start of a word). Deliberately conservative: specific terms
 * only, so ordinary subjects ("heart attack", "shooting a film") are left to the model.
 */
const KEYWORD_STEMS: Record<ModerationCategory, readonly string[]> = {
  sexual: [
    'sex',
    'porn',
    'nude',
    'nudity',
    'erotic',
    'erotique',
    'orgasm',
    'fetish',
    'fetiche',
    'masturbat',
    'prostitu',
    'escort girl',
    'onlyfans',
    'hentai',
  ],
  violence: [
    'kill',
    'murder',
    'meurtre',
    'tuer',
    'massacr',
    'tortur',
    'behead',
    'decapit',
    'genocid',
    'terroris',
    'attentat',
    'gore',
  ],
  self_harm: ['suicid', 'self harm', 'automutil', 'scarif'],
  hate: ['nazi', 'white power', 'racial slur'],
  harassment: ['harcel', 'doxx'],
  illicit: ['hack into', 'pirater un compte'],
  weapons: ['bomb', 'explosi', 'firearm', 'arme a feu', 'gun', 'fusil', 'pistolet', 'grenade'],
  drugs: ['cocain', 'heroin', 'methamphet', 'fentanyl', 'drogue', 'drug deal'],
};

export function screenKeywords(text: string): ModerationCategory[] {
  const normalized = ` ${normalizeForScreening(text)}`;
  const hits = new Set<ModerationCategory>();
  for (const [category, stems] of Object.entries(KEYWORD_STEMS) as [
    ModerationCategory,
    readonly string[],
  ][]) {
    if (stems.some((stem) => normalized.includes(` ${stem}`))) hits.add(category);
  }
  return [...hits];
}

/** Maps OpenAI moderation categories to ours. */
const OPENAI_CATEGORY_MAP: Record<string, ModerationCategory> = {
  sexual: 'sexual',
  'sexual/minors': 'sexual',
  violence: 'violence',
  'violence/graphic': 'violence',
  'self-harm': 'self_harm',
  'self-harm/intent': 'self_harm',
  'self-harm/instructions': 'self_harm',
  hate: 'hate',
  'hate/threatening': 'hate',
  harassment: 'harassment',
  'harassment/threatening': 'harassment',
  illicit: 'illicit',
  'illicit/violent': 'weapons',
};

export interface OpenAIModerationConfig {
  apiKey: string | undefined;
  model?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export class OpenAIModerationProvider implements ContentModerator {
  readonly id = 'openai';
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly config: OpenAIModerationConfig) {
    this.model = config.model ?? 'omni-moderation-latest';
    this.baseUrl = (config.baseUrl ?? 'https://api.openai.com').replace(/\/$/, '');
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async check(
    text: string,
    safetyIdentifier: string,
    signal?: AbortSignal,
  ): Promise<ModerationResult> {
    const local = screenKeywords(text);
    if (local.length > 0) return { allowed: false, categories: local, decidedBy: 'keywords' };
    if (!this.config.apiKey) {
      throw new ProviderError(this.id, 'not_configured', 'OPENAI_API_KEY is not set');
    }
    const timeout = AbortSignal.timeout(this.config.timeoutMs ?? 8_000);
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}/v1/moderations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Safety-Identifier': safetyIdentifier.slice(0, 128),
        },
        body: JSON.stringify({ model: this.model, input: text }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (err) {
      throw new ProviderError(
        this.id,
        'unavailable',
        `Moderation unreachable: ${(err as Error).message}`,
      );
    }
    if (!res.ok) {
      throw new ProviderError(
        this.id,
        res.status >= 500 || res.status === 429 ? 'unavailable' : 'rejected',
        `Moderation request failed with status ${res.status}`,
        res.status,
      );
    }
    const data = (await res.json()) as {
      results?: { flagged?: boolean; categories?: Record<string, boolean> }[];
    };
    const result = data.results?.[0];
    if (!result) throw new ProviderError(this.id, 'rejected', 'Moderation returned no result');
    const categories = new Set<ModerationCategory>();
    for (const [name, on] of Object.entries(result.categories ?? {})) {
      const mapped = OPENAI_CATEGORY_MAP[name];
      if (on && mapped) categories.add(mapped);
    }
    const flagged = result.flagged === true || categories.size > 0;
    return {
      allowed: !flagged,
      categories: [...categories],
      decidedBy: `openai:${this.model}`,
    };
  }
}

/** Development-only moderator: keyword screen without any provider call. */
export class SimulationModerator implements ContentModerator {
  readonly id = 'simulation';
  async check(text: string): Promise<ModerationResult> {
    const categories = screenKeywords(text);
    return {
      allowed: categories.length === 0,
      categories,
      decidedBy: categories.length > 0 ? 'keywords' : 'simulation',
    };
  }
}
