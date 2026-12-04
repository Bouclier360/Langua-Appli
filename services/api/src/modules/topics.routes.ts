import { and, count, desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { companionTopics, safetyEvents, type Database } from '@lingualife/database';
import {
  createCompanionTopicSchema,
  MAX_COMPANION_TOPICS,
  type CompanionTopic,
} from '@lingualife/shared';
import type { AppContext } from '../app';
import { ApiHttpError, notFound } from '../errors';
import { getAccessibleProfile, isUuid } from './access';
import { audit } from './usage';
import { mapProviderError, safetyIdentifier } from './voice.routes';

type TopicRow = typeof companionTopics.$inferSelect;

const toDto = (t: TopicRow): CompanionTopic => ({
  id: t.id,
  title: t.title,
  notes: t.notes,
  createdAt: t.createdAt.toISOString(),
});

export async function listTopics(db: Database, profileId: string): Promise<TopicRow[]> {
  return db
    .select()
    .from(companionTopics)
    .where(eq(companionTopics.profileId, profileId))
    .orderBy(desc(companionTopics.createdAt))
    .limit(MAX_COMPANION_TOPICS);
}

/**
 * "Mes sujets": subjects the learner wants the companion to talk about.
 * Every topic is moderated on the server before it is stored; rejected topics are not
 * stored (only a safety event without the text is recorded).
 */
export function registerTopicRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx;

  app.get<{ Params: { id: string } }>('/profiles/:id/topics', async (req) => {
    const actor = await ctx.requireActor(req);
    const profile = await getAccessibleProfile(db, actor, req.params.id);
    return { topics: (await listTopics(db, profile.id)).map(toDto) };
  });

  app.post<{ Params: { id: string } }>(
    '/profiles/:id/topics',
    {
      config: {
        rateLimit: { max: ctx.config.NODE_ENV === 'test' ? 10_000 : 20, timeWindow: '1 minute' },
      },
    },
    async (req, reply) => {
      const actor = await ctx.requireActor(req);
      const profile = await getAccessibleProfile(db, actor, req.params.id);
      const body = createCompanionTopicSchema.parse(req.body);

      const [existing] = await db
        .select({ n: count() })
        .from(companionTopics)
        .where(eq(companionTopics.profileId, profile.id));
      if ((existing?.n ?? 0) >= MAX_COMPANION_TOPICS) {
        throw new ApiHttpError(
          'topic_limit_reached',
          `You can save up to ${MAX_COMPANION_TOPICS} topics. Delete one to add another.`,
        );
      }

      let verdict;
      try {
        verdict = await ctx.moderator.check(
          body.notes ? `${body.title}\n${body.notes}` : body.title,
          safetyIdentifier(actor.userId, ctx.config.SAFETY_ID_SALT),
        );
      } catch (err) {
        mapProviderError(err);
      }

      if (!verdict.allowed) {
        await db.insert(safetyEvents).values({
          tenantId: profile.tenantId,
          userId: actor.userId,
          sessionId: null,
          kind: 'topic_rejected',
          severity: 'low',
          // The rejected text itself is not stored (data minimisation).
          details: { categories: verdict.categories, decidedBy: verdict.decidedBy },
        });
        throw new ApiHttpError(
          'topic_rejected',
          'This topic cannot be used. LinguaLife does not discuss violent, sexual, hateful or other unsafe subjects. Please choose another topic.',
        );
      }

      const [row] = await db
        .insert(companionTopics)
        .values({
          tenantId: profile.tenantId,
          profileId: profile.id,
          title: body.title,
          notes: body.notes,
          moderatedBy: verdict.decidedBy,
          createdAt: ctx.now(),
        })
        .returning();
      if (!row) throw new Error('Topic creation failed');
      await audit(db, {
        actorUserId: actor.userId,
        tenantId: profile.tenantId,
        action: 'companion_topic.created',
        resourceType: 'companion_topic',
        resourceId: row.id,
        metadata: { moderatedBy: verdict.decidedBy },
      });
      return reply.status(201).send(toDto(row));
    },
  );

  app.delete<{ Params: { id: string; topicId: string } }>(
    '/profiles/:id/topics/:topicId',
    async (req, reply) => {
      const actor = await ctx.requireActor(req);
      const profile = await getAccessibleProfile(db, actor, req.params.id);
      if (!isUuid(req.params.topicId)) throw notFound('Topic');
      const deleted = await db
        .delete(companionTopics)
        .where(
          and(
            eq(companionTopics.id, req.params.topicId),
            eq(companionTopics.profileId, profile.id),
          ),
        )
        .returning({ id: companionTopics.id });
      if (deleted.length === 0) throw notFound('Topic');
      return reply.status(204).send();
    },
  );
}
