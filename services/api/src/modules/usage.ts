import { and, desc, eq } from 'drizzle-orm';
import { estimateCostUsd, type UsageLine } from '@lingualife/ai-engine';
import {
  auditEvents,
  costRecords,
  providerPriceTables,
  usageRecords,
  type Database,
} from '@lingualife/database';
import type { UsageSource } from '@lingualife/shared';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Db = Database | Tx;

export interface UsageContext {
  tenantId: string;
  userId: string;
  profileId: string;
  sessionId: string;
  productId: string;
  feature: string;
  provider: string;
  model: string;
}

export async function recordUsage(
  db: Db,
  ctx: UsageContext,
  lines: readonly UsageLine[],
  source: UsageSource,
  recordedAt: Date,
): Promise<void> {
  const rows = lines
    .filter((l) => l.quantity > 0)
    .map((l) => ({ ...ctx, unit: l.unit, quantity: l.quantity, source, recordedAt }));
  if (rows.length > 0) await db.insert(usageRecords).values(rows);
}

/**
 * Records an ESTIMATED cost from token usage and the latest configured price table.
 * When no price table exists for the model, nothing is recorded rather than guessing.
 */
export async function recordEstimatedCost(
  db: Db,
  ctx: UsageContext,
  lines: readonly UsageLine[],
  recordedAt: Date,
): Promise<number> {
  const prices = await db
    .select()
    .from(providerPriceTables)
    .where(
      and(eq(providerPriceTables.provider, ctx.provider), eq(providerPriceTables.model, ctx.model)),
    )
    .orderBy(desc(providerPriceTables.effectiveFrom))
    .limit(1);
  const table = prices[0];
  if (!table) return 0;
  const amount = estimateCostUsd(lines, table.prices);
  if (amount > 0) {
    await db.insert(costRecords).values({
      tenantId: ctx.tenantId,
      sessionId: ctx.sessionId,
      productId: ctx.productId,
      provider: ctx.provider,
      model: ctx.model,
      amountUsd: amount,
      isEstimate: true,
      priceTableId: table.id,
      recordedAt,
    });
  }
  return amount;
}

export async function audit(
  db: Db,
  event: {
    actorUserId: string | null;
    tenantId?: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await db.insert(auditEvents).values({
    actorUserId: event.actorUserId,
    tenantId: event.tenantId ?? null,
    action: event.action,
    resourceType: event.resourceType,
    resourceId: event.resourceId ?? null,
    metadata: event.metadata ?? {},
  });
}

/** Percentile over integer samples (nearest-rank). */
export function percentile(samples: readonly number[], p: number): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1] ?? null;
}
