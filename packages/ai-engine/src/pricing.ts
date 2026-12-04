import type { UsageUnit } from '@lingualife/shared';

/**
 * Cost estimation. Prices come from the `provider_price_tables` database table at runtime
 * (configurable, SPEC §74/§83); this module only does the arithmetic.
 * Results are always ESTIMATES, to be reconciled with provider invoices.
 */

export type PriceTable = Partial<Record<UsageUnit, number>>; // USD per 1M units

export interface UsageLine {
  unit: UsageUnit;
  quantity: number;
}

export function estimateCostUsd(usage: readonly UsageLine[], prices: PriceTable): number {
  let total = 0;
  for (const line of usage) {
    const perMillion = prices[line.unit];
    if (perMillion === undefined) continue;
    total += (line.quantity / 1_000_000) * perMillion;
  }
  return Math.round(total * 1_000_000) / 1_000_000;
}
