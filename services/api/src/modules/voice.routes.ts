import { createHash } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { ProviderError } from '@lingualife/ai-engine';
import { buildSpeakSessionPrompt, PolicyViolationError } from '@lingualife/conversation-engine';
import {
  conversationSessions,
  conversationTurns,
  learningProfiles,
  type Database,
} from '@lingualife/database';
import {
  appendTranscriptRequestSchema,
  endVoiceSessionRequestSchema,
  startVoiceSessionRequestSchema,
  type EndVoiceSessionResponse,
  type StartVoiceSessionResponse,
} from '@lingualife/shared';
import type { AppContext } from '../app';
import { ApiHttpError, notFound } from '../errors';
import {
  assertAgeBandEnabled,
  assertConsents,
  getAccessibleProfile,
  isFlagEnabled,
  isUuid,
  type Actor,
} from './access';
import { listTopics } from './topics.routes';
import { assertPlatformBudget, expireStaleSessions, reserveVoiceAllowance } from './quota';
import { audit, percentile, recordEstimatedCost, recordUsage, type UsageContext } from './usage';

/** Extra time after the session limit before the server treats a session as abandoned. */
const EXPIRY_GRACE_SECONDS = 120;

export function safetyIdentifier(userId: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${userId}`).digest('hex').slice(0, 64);
}

export function mapProviderError(err: unknown): never {
  if (err instanceof ProviderError) {
    if (err.kind === 'not_configured') {
      throw new ApiHttpError(
        'provider_not_configured',
        'The AI provider is not configured on the server.',
      );
    }
    throw new ApiHttpError(
      'provider_unavailable',
      'The AI service is temporarily unavailable. Please try again in a moment.',
    );
  }
  throw err;
}

export async function getOwnedSession(db: Database, actor: Actor, sessionId: string) {
  if (!isUuid(sessionId)) throw notFound('Session');
  const rows = await db
    .select()
    .from(conversationSessions)
    .where(
      and(eq(conversationSessions.id, sessionId), eq(conversationSessions.userId, actor.userId)),
    )
    .limit(1);
  const s = rows[0];
  if (!s) throw notFound('Session');
  return s;
}

export function registerVoiceRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db, config } = ctx;

  app.post(
    '/voice/sessions',
    {
      config: {
        rateLimit: { max: config.NODE_ENV === 'test' ? 10_000 : 10, timeWindow: '1 minute' },
      },
    },
    async (req, reply): Promise<StartVoiceSessionResponse> => {
      const actor = await ctx.requireActor(req);
      const body = startVoiceSessionRequestSchema.parse(req.body);
      const now = ctx.now();

      // Authorization and policy checks happen before any provider credential exists.
      const profile = await getAccessibleProfile(db, actor, body.profileId);
      await assertAgeBandEnabled(db, profile.ageBand);
      await assertConsents(db, actor.userId, ['terms', 'privacy', 'ai_processing']);
      await expireStaleSessions(db, actor.userId, now);
      const allowance = await reserveVoiceAllowance(db, {
        tenantId: profile.tenantId,
        profileId: profile.id,
        userId: actor.userId,
        now,
      });
      await assertPlatformBudget(db, config.PLATFORM_MONTHLY_BUDGET_USD, now);

      // Companion mode uses the learner's saved (already moderated) topics.
      const savedTopics =
        body.mode === 'companion'
          ? (await listTopics(db, profile.id)).map((t) => ({ title: t.title, notes: t.notes }))
          : undefined;

      let built;
      try {
        built = buildSpeakSessionPrompt(
          {
            channel: 'voice',
            mode: body.mode,
            learner: {
              displayName: profile.displayName,
              ageBand: profile.ageBand as never,
              nativeLanguage: profile.nativeLanguage as never,
              selfReportedLevel: (profile.selfReportedLevel as never) ?? null,
              correctionMode: profile.correctionMode as never,
              speakingSpeed: profile.speakingSpeed,
            },
            targetLanguage: profile.targetLanguage as never,
            topic: body.topic,
            savedTopics,
            capabilities: { webRetrieval: await isFlagEnabled(db, 'speak.web_retrieval') },
          },
          // Ages were checked against feature flags above; the builder re-checks as defence in depth.
          ['adult', 'teen', 'child'],
        );
      } catch (err) {
        if (err instanceof PolicyViolationError)
          throw new ApiHttpError('age_restricted', err.message);
        throw err;
      }

      const provider = ctx.voiceProvider;
      const model = provider.id === 'simulation' ? 'simulation' : config.OPENAI_REALTIME_MODEL;
      const [session] = await db
        .insert(conversationSessions)
        .values({
          tenantId: profile.tenantId,
          profileId: profile.id,
          userId: actor.userId,
          productId: 'speak',
          channel: 'voice',
          mode: body.mode,
          provider: provider.id,
          model,
          promptVersion: built.promptVersion,
          status: 'created',
          maxDurationSeconds: allowance.maxDurationSeconds,
          startedAt: now,
          expiresAt: new Date(
            now.getTime() + (allowance.maxDurationSeconds + EXPIRY_GRACE_SECONDS) * 1000,
          ),
        })
        .returning();
      if (!session) throw new Error('Session creation failed');

      let grant;
      try {
        grant = await provider.createSession({
          model,
          instructions: built.instructions,
          voice: config.OPENAI_REALTIME_VOICE,
          speakingSpeed: profile.speakingSpeed,
          turnTaking: built.turnTaking,
          credentialTtlSeconds: config.VOICE_CREDENTIAL_TTL_SECONDS,
          safetyIdentifier: safetyIdentifier(actor.userId, config.SAFETY_ID_SALT),
          endConversationTool: body.mode === 'companion',
        });
      } catch (err) {
        await db
          .update(conversationSessions)
          .set({
            status: 'failed',
            endedAt: ctx.now(),
            durationSeconds: 0,
            endReason: 'provider_error',
          })
          .where(eq(conversationSessions.id, session.id));
        req.log.warn(
          { provider: provider.id, kind: (err as ProviderError).kind },
          'Voice provider error',
        );
        mapProviderError(err);
      }

      await db
        .update(conversationSessions)
        .set({ status: 'active' })
        .where(eq(conversationSessions.id, session.id));
      await audit(db, {
        actorUserId: actor.userId,
        tenantId: profile.tenantId,
        action: 'voice_session.started',
        resourceType: 'conversation_session',
        resourceId: session.id,
        metadata: {
          provider: provider.id,
          model,
          maxDurationSeconds: allowance.maxDurationSeconds,
        },
      });

      reply.header('cache-control', 'no-store');
      return {
        sessionId: session.id,
        provider: grant.provider,
        model: grant.model,
        transport: grant.transport,
        maxDurationSeconds: allowance.maxDurationSeconds,
        expiresAt: grant.expiresAt.toISOString(),
      };
    },
  );

  app.post<{ Params: { id: string } }>(
    '/voice/sessions/:id/end',
    async (req): Promise<EndVoiceSessionResponse> => {
      const actor = await ctx.requireActor(req);
      const body = endVoiceSessionRequestSchema.parse(req.body ?? {});
      const s = await getOwnedSession(db, actor, req.params.id);
      if (s.channel !== 'voice') throw notFound('Session');

      if (!['created', 'active'].includes(s.status)) {
        // Idempotent: ending twice returns the recorded result.
        return {
          sessionId: s.id,
          durationSeconds: s.durationSeconds ?? 0,
          estimatedCostUsd: 0,
          costIsEstimate: true,
        };
      }

      const now = ctx.now();
      // Duration is measured by the server and capped at the allowed maximum.
      const elapsed = Math.max(0, Math.round((now.getTime() - s.startedAt.getTime()) / 1000));
      const durationSeconds = Math.min(elapsed, s.maxDurationSeconds);
      const latencies = body.latencySamples.map((l) => l.endOfSpeechToFirstAudioMs);
      const usageCtx: UsageContext = {
        tenantId: s.tenantId,
        userId: s.userId,
        profileId: s.profileId,
        sessionId: s.id,
        productId: s.productId,
        feature: 'voice_conversation',
        provider: s.provider,
        model: s.model,
      };

      let estimatedCostUsd = 0;
      await db.transaction(async (tx) => {
        const updated = await tx
          .update(conversationSessions)
          .set({
            status: 'ended',
            endedAt: now,
            durationSeconds,
            endReason: body.reason,
            latencyP50Ms: percentile(latencies, 50),
            latencyP90Ms: percentile(latencies, 90),
            latencySampleCount: latencies.length,
          })
          .where(
            and(
              eq(conversationSessions.id, s.id),
              inArray(conversationSessions.status, ['created', 'active']),
            ),
          )
          .returning({ id: conversationSessions.id });
        if (updated.length === 0) return; // ended concurrently
        await recordUsage(
          tx,
          usageCtx,
          [{ unit: 'voice_seconds', quantity: durationSeconds }],
          'server_estimate',
          now,
        );
        // Token usage reported by the client from provider events: kept for cost
        // estimation and reconciliation, never trusted for allowances.
        await recordUsage(tx, usageCtx, body.usage, 'client_reported', now);
        estimatedCostUsd = await recordEstimatedCost(tx, usageCtx, body.usage, now);
      });

      return { sessionId: s.id, durationSeconds, estimatedCostUsd, costIsEstimate: true };
    },
  );

  /** Stores transcript turns only when the learner opted in (SPEC §70, §85). */
  app.post<{ Params: { id: string } }>('/voice/sessions/:id/transcript', async (req, reply) => {
    const actor = await ctx.requireActor(req);
    const body = appendTranscriptRequestSchema.parse(req.body);
    const s = await getOwnedSession(db, actor, req.params.id);
    const [profile] = await db
      .select({ keep: learningProfiles.keepTranscripts })
      .from(learningProfiles)
      .where(eq(learningProfiles.id, s.profileId))
      .limit(1);
    if (!profile?.keep) return reply.status(202).send({ stored: 0 });
    await db.insert(conversationTurns).values(
      body.turns.map((t) => ({
        tenantId: s.tenantId,
        sessionId: s.id,
        role: t.role,
        text: t.text,
        occurredAt: new Date(t.occurredAt),
      })),
    );
    return reply.status(201).send({ stored: body.turns.length });
  });
}
