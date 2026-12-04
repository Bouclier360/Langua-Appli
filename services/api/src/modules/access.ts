import { and, eq, isNull } from 'drizzle-orm';
import {
  consents,
  featureFlags,
  learningProfiles,
  memberships,
  type Database,
} from '@lingualife/database';
import type { AgeBand, ConsentType } from '@lingualife/shared';
import { ApiHttpError, notFound } from '../errors';

/**
 * Resource-based authorization (SPEC §9, §84). Every route resolves resources through
 * these helpers, which check tenant membership on the server for every request.
 */

export interface Actor {
  userId: string;
  email: string;
  name: string;
}

export type ProfileRow = typeof learningProfiles.$inferSelect;

/** Returns the profile only if the actor is a member of its tenant and may use it. */
export async function getAccessibleProfile(
  db: Database,
  actor: Actor,
  profileId: string,
): Promise<ProfileRow> {
  if (!isUuid(profileId)) throw notFound('Profile');
  const rows = await db
    .select({ profile: learningProfiles, role: memberships.role })
    .from(learningProfiles)
    .innerJoin(
      memberships,
      and(
        eq(memberships.tenantId, learningProfiles.tenantId),
        eq(memberships.userId, actor.userId),
      ),
    )
    .where(eq(learningProfiles.id, profileId))
    .limit(1);
  const row = rows[0];
  if (!row) throw notFound('Profile');
  // Adult privacy (SPEC §18): a profile bound to another adult user is private to that user.
  if (row.profile.userId !== null && row.profile.userId !== actor.userId) throw notFound('Profile');
  return row.profile;
}

export async function isFlagEnabled(db: Database, key: string): Promise<boolean> {
  const rows = await db
    .select({ enabled: featureFlags.enabled })
    .from(featureFlags)
    .where(eq(featureFlags.key, key))
    .limit(1);
  return rows[0]?.enabled ?? false;
}

/** Adults are always allowed; teen/child profiles require their flag (SPEC §86, decision D7). */
export async function assertAgeBandEnabled(db: Database, ageBand: AgeBand | string): Promise<void> {
  if (ageBand === 'adult') return;
  if (ageBand === 'teen' && (await isFlagEnabled(db, 'age.teen'))) return;
  if (ageBand === 'child' && (await isFlagEnabled(db, 'age.child'))) return;
  throw new ApiHttpError(
    'age_restricted',
    'This experience is not yet available for this age group.',
  );
}

export async function assertConsents(
  db: Database,
  userId: string,
  required: readonly ConsentType[],
): Promise<void> {
  const rows = await db
    .select({ type: consents.type })
    .from(consents)
    .where(and(eq(consents.userId, userId), isNull(consents.revokedAt)));
  const have = new Set(rows.map((r) => r.type));
  const missing = required.filter((t) => !have.has(t));
  if (missing.length > 0) {
    throw new ApiHttpError('consent_required', `Missing consent: ${missing.join(', ')}`);
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}
