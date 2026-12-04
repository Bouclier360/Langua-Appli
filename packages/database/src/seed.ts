import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { createDatabase, type Database } from './client';
import {
  featureFlags,
  planEntitlements,
  products,
  providerPriceTables,
  subscriptionPlans,
} from './schema';
import { FEATURE_FLAGS, PLANS, PLAN_ENTITLEMENTS, PRICE_TABLES, PRODUCTS } from './seed-data';

/** Idempotent: safe to run on every deployment. Existing flag values are not overwritten. */
export async function seed(db: Database): Promise<void> {
  await db
    .insert(products)
    .values([...PRODUCTS])
    .onConflictDoUpdate({ target: products.id, set: { name: sql`excluded.name` } });
  await db
    .insert(subscriptionPlans)
    .values(PLANS)
    .onConflictDoUpdate({ target: subscriptionPlans.id, set: { name: sql`excluded.name` } });
  await db.insert(planEntitlements).values(PLAN_ENTITLEMENTS).onConflictDoNothing();
  await db
    .insert(featureFlags)
    .values([...FEATURE_FLAGS])
    .onConflictDoNothing();
  await db
    .insert(providerPriceTables)
    .values(PRICE_TABLES.map((p) => ({ ...p, effectiveFrom: new Date(`${p.version}T00:00:00Z`) })))
    .onConflictDoNothing();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }
  const { db, close } = createDatabase(url, { max: 1 });
  seed(db)
    .then(() => console.log('Seed applied.'))
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => close());
}
