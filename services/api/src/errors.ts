import type { ApiErrorCode } from '@lingualife/shared';

const STATUS: Record<ApiErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  validation_failed: 400,
  not_onboarded: 409,
  consent_required: 403,
  age_restricted: 403,
  entitlement_missing: 403,
  daily_limit_reached: 429,
  concurrent_session_limit: 429,
  platform_budget_exhausted: 503,
  provider_unavailable: 503,
  provider_not_configured: 503,
  rate_limited: 429,
  topic_rejected: 422,
  topic_limit_reached: 409,
  internal_error: 500,
};

export class ApiHttpError extends Error {
  readonly status: number;
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = STATUS[code];
  }
}

/** Not-found is also used for resources the actor may not see, to avoid leaking existence. */
export const notFound = (what = 'Resource') => new ApiHttpError('not_found', `${what} not found`);
