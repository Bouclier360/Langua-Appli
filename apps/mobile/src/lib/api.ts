import {
  apiErrorSchema,
  companionTopicListSchema,
  companionTopicSchema,
  type CreateCompanionTopic,
  endVoiceSessionResponseSchema,
  meResponseSchema,
  profileResponseSchema,
  quotaStatusSchema,
  startVoiceSessionResponseSchema,
  textMessageResponseSchema,
  type AppendTranscriptRequest,
  type ApiErrorCode,
  type EndVoiceSessionRequest,
  type OnboardingRequest,
  type StartVoiceSessionRequest,
  type TextMessageRequest,
  type UiLanguage,
  type UpdateProfileSettings,
} from '@lingualife/shared';
import type { z } from 'zod';
import { authClient } from './auth-client';
import { API_URL } from './config';
import type { TFunction } from '../i18n';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode | 'network_error',
    message: string,
  ) {
    super(message);
  }
}

async function request<S extends z.ZodType>(
  method: string,
  path: string,
  schema: S | null,
  body?: unknown,
): Promise<z.infer<S>> {
  const cookie = await authClient.getCookie();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'omit',
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiRequestError(
      0,
      'network_error',
      'Cannot reach the server. Check your connection.',
    );
  }
  const json: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(json);
    if (parsed.success) {
      throw new ApiRequestError(res.status, parsed.data.error.code, parsed.data.error.message);
    }
    throw new ApiRequestError(res.status, 'internal_error', 'Unexpected server response.');
  }
  return (schema ? schema.parse(json) : json) as z.infer<S>;
}

export const api = {
  me: () => request('GET', '/v1/me', meResponseSchema),
  onboard: (body: OnboardingRequest) => request('POST', '/v1/onboarding', meResponseSchema, body),
  updateSettings: (profileId: string, body: UpdateProfileSettings) =>
    request('PATCH', `/v1/profiles/${profileId}/settings`, profileResponseSchema, body),
  setUiLanguage: (uiLanguage: UiLanguage | null) =>
    request('PUT', '/v1/me/ui-language', null, { uiLanguage }),
  setLastProduct: (product: 'speak') => request('PUT', '/v1/me/last-product', null, { product }),
  quota: (profileId: string) =>
    request('GET', `/v1/quota?profileId=${encodeURIComponent(profileId)}`, quotaStatusSchema),
  startVoice: (body: StartVoiceSessionRequest) =>
    request('POST', '/v1/voice/sessions', startVoiceSessionResponseSchema, body),
  endVoice: (sessionId: string, body: EndVoiceSessionRequest) =>
    request('POST', `/v1/voice/sessions/${sessionId}/end`, endVoiceSessionResponseSchema, body),
  appendTranscript: (sessionId: string, body: AppendTranscriptRequest) =>
    request('POST', `/v1/voice/sessions/${sessionId}/transcript`, null, body),
  sendText: (body: TextMessageRequest) =>
    request('POST', '/v1/text/messages', textMessageResponseSchema, body),
  report: (body: {
    sessionId: string;
    category: 'inappropriate' | 'incorrect_information' | 'harmful' | 'other';
    comment?: string;
  }) => request('POST', '/v1/safety/reports', null, body),
  listTopics: (profileId: string) =>
    request('GET', `/v1/profiles/${profileId}/topics`, companionTopicListSchema),
  addTopic: (profileId: string, body: CreateCompanionTopic) =>
    request('POST', `/v1/profiles/${profileId}/topics`, companionTopicSchema, body),
  deleteTopic: (profileId: string, topicId: string) =>
    request('DELETE', `/v1/profiles/${profileId}/topics/${topicId}`, null),
  deleteAccount: () => request('DELETE', '/v1/me', null, { confirm: 'DELETE' }),
};

/** User-facing message for an API error, in the interface language. */
export function friendlyError(err: unknown, t: TFunction): string {
  if (!(err instanceof ApiRequestError)) return t('error.generic');
  switch (err.code) {
    case 'network_error':
      return t('error.network');
    case 'daily_limit_reached':
      return t('error.dailyLimit');
    case 'concurrent_session_limit':
      return t('error.concurrent');
    case 'platform_budget_exhausted':
    case 'provider_unavailable':
    case 'provider_not_configured':
      return t('error.voiceUnavailable');
    case 'age_restricted':
      return t('error.ageRestricted');
    case 'rate_limited':
      return t('error.rateLimited');
    case 'unauthorized':
      return t('error.unauthorized');
    case 'consent_required':
      return t('error.consent');
    case 'validation_failed':
      return t('error.invalid');
    case 'topic_rejected':
      return t('error.topicRejected');
    case 'topic_limit_reached':
      return t('error.topicLimit');
    default:
      return t('error.generic');
  }
}
