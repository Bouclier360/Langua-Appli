import { and, eq, gt, gte, inArray, isNull, lt, lte, ne, or, sql, sum } from 'drizzle-orm';
import {
  conversationSessions,
  costRecords,
  planEntitlements,
  subscriptions,
  usageRecords,
  type Database,
  type EntitlementLimits,
} from '@lingualife/database';
import type { EntitlementKey, QuotaStatus } from '@lingualife/shared';
import { ApiHttpError } from '../errors';

/**
 * Entitlements and spending controls (SPEC §74, §83). Limits come from the plans attached
 * to the tenant's active subscriptions; nothing commercial is hard-coded.
 */

export async function getLimits(
  db: Database,
  tenantId: string,
  key: EntitlementKey,
  now: Date,
): Promise<EntitlementLimits | null> {
  const rows = await db
    .select({ limits: planEntitlements.limits })
    .from(subscriptions)
    .innerJoin(planEntitlements, eq(planEntitlements.planId, subscriptions.planId))
    .where(
      and(
        eq(subscriptions.tenantId, tenantId),
        eq(subscriptions.status, 'active'),
        lte(subscriptions.startsAt, now),
        or(isNull(subscriptions.endsAt), gt(subscriptions.endsAt, now)),
        eq(planEntitlements.entitlementKey, key),
      ),
    );
  if (rows.length === 0) return null;
  // Several active plans: take the most generous value for each limit.
  const merged: EntitlementLimits = {};
  for (const { limits } of rows) {
    for (const [k, v] of Object.entries(limits) as [keyof EntitlementLimits, number][]) {
      merged[k] = Math.max(merged[k] ?? 0, v);
    }
  }
  return merged;
}

export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function startOfUtcMonth(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/**
 * Sessions left active past their expiry are closed conservatively: they are charged their
 * full maximum duration, so an abandoned session can never be used to bypass limits.
 */
export async function expireStaleSessions(db: Database, userId: string, now: Date): Promise<void> {
  const stale = await db
    .select()
    .from(conversationSessions)
    .where(
      and(
        eq(conversationSessions.userId, userId),
        inArray(conversationSessions.status, ['created', 'active']),
        lt(conversationSessions.expiresAt, now),
      ),
    );
  for (const s of stale) {
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(conversationSessions)
        .set({
          status: 'expired',
          endedAt: s.expiresAt,
          durationSeconds: s.channel === 'voice' ? s.maxDurationSeconds : 0,
          endReason: 'expired',
        })
        .where(
          and(
            eq(conversationSessions.id, s.id),
            inArray(conversationSessions.status, ['created', 'active']),
          ),
        )
        .returning({ id: conversationSessions.id });
      if (updated.length === 0 || s.channel !== 'voice') return;
      await tx.insert(usageRecords).values({
        tenantId: s.tenantId,
        userId: s.userId,
        profileId: s.profileId,
        sessionId: s.id,
        productId: s.productId,
        feature: 'voice_conversation',
        provider: s.provider,
        model: s.model,
        unit: 'voice_seconds',
        quantity: s.maxDurationSeconds,
        source: 'server_estimate',
        recordedAt: now,
      });
    });
  }
}

async function sumUsage(
  db: Database,
  profileId: string,
  unit: string,
  since: Date,
): Promise<number> {
  const rows = await db
    .select({ total: sum(usageRecords.quantity) })
    .from(usageRecords)
    .where(
      and(
        eq(usageRecords.profileId, profileId),
        eq(usageRecords.unit, unit),
        // Client-reported figures never count towards (or against) allowances.
        ne(usageRecords.source, 'client_reported'),
        gte(usageRecords.recordedAt, since),
      ),
    );
  return Number(rows[0]?.total ?? 0);
}

export async function getQuotaStatus(
  db: Database,
  tenantId: string,
  profileId: string,
  now: Date,
): Promise<QuotaStatus> {
  const day = startOfUtcDay(now);
  const [voice, text, voiceUsed, textUsed] = await Promise.all([
    getLimits(db, tenantId, 'speak.voice', now),
    getLimits(db, tenantId, 'speak.text', now),
    sumUsage(db, profileId, 'voice_seconds', day),
    sumUsage(db, profileId, 'text_messages', day),
  ]);
  return {
    voiceSecondsUsedToday: voiceUsed,
    voiceSecondsDailyLimit: voice?.dailyVoiceSeconds ?? 0,
    maxSessionSeconds: voice?.maxSessionSeconds ?? 60,
    textMessagesUsedToday: textUsed,
    textMessagesDailyLimit: text?.dailyTextMessages ?? 0,
  };
}

/** Hard platform-level spending control (SPEC §83). Uses estimated costs. */
export async function assertPlatformBudget(
  db: Database,
  monthlyBudgetUsd: number,
  now: Date,
): Promise<void> {
  const rows = await db
    .select({ total: sum(costRecords.amountUsd) })
    .from(costRecords)
    .where(gte(costRecords.recordedAt, startOfUtcMonth(now)));
  const spent = Number(rows[0]?.total ?? 0);
  if (spent >= monthlyBudgetUsd) {
    throw new ApiHttpError(
      'platform_budget_exhausted',
      'The monthly AI budget has been reached. Voice and text conversations are paused.',
    );
  }
}

export interface VoiceAllowance {
  maxDurationSeconds: number;
}

/** Checks entitlement, daily allowance and concurrency before any credential is issued. */
export async function reserveVoiceAllowance(
  db: Database,
  params: { tenantId: string; profileId: string; userId: string; now: Date },
): Promise<VoiceAllowance> {
  const limits = await getLimits(db, params.tenantId, 'speak.voice', params.now);
  if (!limits) {
    throw new ApiHttpError(
      'entitlement_missing',
      'Voice conversations are not included in your plan.',
    );
  }
  const used = await sumUsage(db, params.profileId, 'voice_seconds', startOfUtcDay(params.now));
  const remaining = (limits.dailyVoiceSeconds ?? 0) - used;
  if (remaining < 60) {
    throw new ApiHttpError(
      'daily_limit_reached',
      'You have used today’s voice conversation time. You can still practise in text, or come back tomorrow.',
    );
  }
  const active = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(conversationSessions)
    .where(
      and(
        eq(conversationSessions.userId, params.userId),
        eq(conversationSessions.channel, 'voice'),
        inArray(conversationSessions.status, ['created', 'active']),
      ),
    );
  if ((active[0]?.n ?? 0) >= (limits.maxConcurrentSessions ?? 1)) {
    throw new ApiHttpError(
      'concurrent_session_limit',
      'A voice conversation is already in progress. End it before starting a new one.',
    );
  }
  return { maxDurationSeconds: Math.min(limits.maxSessionSeconds ?? 600, remaining) };
}

export async function assertTextAllowance(
  db: Database,
  params: { tenantId: string; profileId: string; now: Date },
): Promise<void> {
  const limits = await getLimits(db, params.tenantId, 'speak.text', params.now);
  if (!limits) {
    throw new ApiHttpError(
      'entitlement_missing',
      'Text conversations are not included in your plan.',
    );
  }
  const used = await sumUsage(db, params.profileId, 'text_messages', startOfUtcDay(params.now));
  if (used >= (limits.dailyTextMessages ?? 0)) {
    throw new ApiHttpError('daily_limit_reached', 'You have reached today’s text message limit.');
  }
}
