import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  consents,
  learningProfiles,
  memberships,
  products,
  subscriptionPlans,
  subscriptions,
  tenants,
  user,
  userPreferences,
  type Database,
} from '@lingualife/database';
import {
  CONSENT_TYPES,
  PRODUCT_IDS,
  onboardingRequestSchema,
  updateProfileSettingsSchema,
  updateUiLanguageSchema,
  type MeResponse,
  type ProductId,
  type ProfileResponse,
  type UiLanguage,
} from '@lingualife/shared';
import type { AppContext } from '../app';
import { ApiHttpError } from '../errors';
import { assertAgeBandEnabled, getAccessibleProfile, type ProfileRow } from './access';
import { expireStaleSessions, getQuotaStatus } from './quota';
import { audit } from './usage';

export function toProfileResponse(p: ProfileRow): ProfileResponse {
  return {
    id: p.id,
    tenantId: p.tenantId,
    displayName: p.displayName,
    ageBand: p.ageBand as ProfileResponse['ageBand'],
    targetLanguage: p.targetLanguage as ProfileResponse['targetLanguage'],
    settings: {
      correctionMode: p.correctionMode as ProfileResponse['settings']['correctionMode'],
      speakingSpeed: p.speakingSpeed,
      subtitlesEnabled: p.subtitlesEnabled,
      keepTranscripts: p.keepTranscripts,
      selfReportedLevel: p.selfReportedLevel as ProfileResponse['settings']['selfReportedLevel'],
      nativeLanguage: p.nativeLanguage as ProfileResponse['settings']['nativeLanguage'],
    },
  };
}

async function buildMe(
  db: Database,
  actor: { userId: string; email: string; name: string },
): Promise<MeResponse> {
  const [prefs, profileRows, enabled] = await Promise.all([
    db.select().from(userPreferences).where(eq(userPreferences.userId, actor.userId)).limit(1),
    db
      .select({ profile: learningProfiles })
      .from(learningProfiles)
      .innerJoin(
        memberships,
        and(
          eq(memberships.tenantId, learningProfiles.tenantId),
          eq(memberships.userId, actor.userId),
        ),
      )
      .where(eq(learningProfiles.userId, actor.userId)),
    db.select({ id: products.id }).from(products).where(eq(products.enabled, true)),
  ]);
  return {
    user: { id: actor.userId, email: actor.email, name: actor.name },
    onboarded: profileRows.length > 0,
    profiles: profileRows.map((r) => toProfileResponse(r.profile)),
    lastProduct: (prefs[0]?.lastProduct as ProductId | null | undefined) ?? null,
    uiLanguage: (prefs[0]?.uiLanguage as UiLanguage | null | undefined) ?? null,
    enabledProducts: enabled.map((p) => p.id as ProductId),
  };
}

export function registerAccountRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx;

  app.get('/me', async (req) => buildMe(db, await ctx.requireActor(req)));

  /** Creates the individual tenant, the first learning profile, consents and the free plan. */
  app.post('/onboarding', async (req) => {
    const actor = await ctx.requireActor(req);
    const body = onboardingRequestSchema.parse(req.body);

    const existing = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(eq(memberships.userId, actor.userId))
      .limit(1);
    if (existing.length > 0) return buildMe(db, actor);

    await assertAgeBandEnabled(db, body.ageBand);
    const given = new Set(
      body.consents.filter((c) => c.version === ctx.config.CONSENT_VERSION).map((c) => c.type),
    );
    const missing = CONSENT_TYPES.filter((t) => !given.has(t));
    if (missing.length > 0) {
      throw new ApiHttpError('consent_required', `Missing consent: ${missing.join(', ')}`);
    }

    await db.transaction(async (tx) => {
      const [tenant] = await tx
        .insert(tenants)
        .values({ kind: 'individual', name: body.displayName })
        .returning();
      if (!tenant) throw new Error('Tenant creation failed');
      await tx
        .insert(memberships)
        .values({ tenantId: tenant.id, userId: actor.userId, role: 'owner' });
      await tx
        .insert(userPreferences)
        .values({ userId: actor.userId, lastProduct: 'speak' })
        .onConflictDoUpdate({ target: userPreferences.userId, set: { lastProduct: 'speak' } });
      await tx.insert(consents).values(
        CONSENT_TYPES.map((type) => ({
          userId: actor.userId,
          tenantId: tenant.id,
          type,
          version: ctx.config.CONSENT_VERSION,
        })),
      );
      await tx.insert(learningProfiles).values({
        tenantId: tenant.id,
        userId: actor.userId,
        displayName: body.displayName,
        ageBand: body.ageBand,
        nativeLanguage: body.nativeLanguage,
        targetLanguage: 'en',
        goal: body.goal,
        selfReportedLevel: body.selfReportedLevel ?? null,
      });
      const defaultPlans = await tx
        .select({ id: subscriptionPlans.id })
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.isDefault, true));
      if (defaultPlans.length > 0) {
        await tx
          .insert(subscriptions)
          .values(
            defaultPlans.map((p) => ({ tenantId: tenant.id, planId: p.id, startsAt: ctx.now() })),
          );
      }
      await audit(tx, {
        actorUserId: actor.userId,
        tenantId: tenant.id,
        action: 'onboarding.completed',
        resourceType: 'tenant',
        resourceId: tenant.id,
        metadata: { consentVersion: ctx.config.CONSENT_VERSION },
      });
    });
    return buildMe(db, actor);
  });

  app.patch<{ Params: { id: string } }>('/profiles/:id/settings', async (req) => {
    const actor = await ctx.requireActor(req);
    const profile = await getAccessibleProfile(db, actor, req.params.id);
    const patch = updateProfileSettingsSchema.parse(req.body);
    const [updated] = await db
      .update(learningProfiles)
      .set({
        ...(patch.correctionMode !== undefined && { correctionMode: patch.correctionMode }),
        ...(patch.speakingSpeed !== undefined && { speakingSpeed: patch.speakingSpeed }),
        ...(patch.subtitlesEnabled !== undefined && { subtitlesEnabled: patch.subtitlesEnabled }),
        ...(patch.keepTranscripts !== undefined && { keepTranscripts: patch.keepTranscripts }),
        ...(patch.selfReportedLevel !== undefined && {
          selfReportedLevel: patch.selfReportedLevel,
        }),
        ...(patch.nativeLanguage !== undefined && { nativeLanguage: patch.nativeLanguage }),
      })
      .where(eq(learningProfiles.id, profile.id))
      .returning();
    return toProfileResponse(updated!);
  });

  /** Interface language (French or English); null returns to the device default. */
  app.put('/me/ui-language', async (req) => {
    const actor = await ctx.requireActor(req);
    const { uiLanguage } = updateUiLanguageSchema.parse(req.body);
    await db
      .insert(userPreferences)
      .values({ userId: actor.userId, uiLanguage })
      .onConflictDoUpdate({ target: userPreferences.userId, set: { uiLanguage } });
    return { uiLanguage };
  });

  app.put('/me/last-product', async (req) => {
    const actor = await ctx.requireActor(req);
    const { product } = z.object({ product: z.enum(PRODUCT_IDS) }).parse(req.body);
    await db
      .insert(userPreferences)
      .values({ userId: actor.userId, lastProduct: product })
      .onConflictDoUpdate({ target: userPreferences.userId, set: { lastProduct: product } });
    return { lastProduct: product };
  });

  app.get<{ Querystring: { profileId?: string } }>('/quota', async (req) => {
    const actor = await ctx.requireActor(req);
    const profile = await getAccessibleProfile(db, actor, req.query.profileId ?? '');
    const now = ctx.now();
    await expireStaleSessions(db, actor.userId, now);
    return getQuotaStatus(db, profile.tenantId, profile.id, now);
  });

  /**
   * Account deletion (SPEC §8, §84; also required by app stores). Removes tenants the user
   * owns (cascading to profiles, sessions, transcripts, usage) and the identity itself.
   */
  app.delete('/me', async (req, reply) => {
    const actor = await ctx.requireActor(req);
    const { confirm } = z.object({ confirm: z.literal('DELETE') }).parse(req.body ?? {});
    void confirm;
    await db.transaction(async (tx) => {
      const owned = await tx
        .select({ tenantId: memberships.tenantId })
        .from(memberships)
        .where(and(eq(memberships.userId, actor.userId), eq(memberships.role, 'owner')));
      const tenantIds = owned.map((o) => o.tenantId);
      await audit(tx, {
        actorUserId: null,
        action: 'account.deleted',
        resourceType: 'user',
        resourceId: null,
        metadata: { tenantCount: tenantIds.length },
      });
      if (tenantIds.length > 0) await tx.delete(tenants).where(inArray(tenants.id, tenantIds));
      await tx.delete(user).where(eq(user.id, actor.userId));
    });
    return reply.status(204).send();
  });
}
