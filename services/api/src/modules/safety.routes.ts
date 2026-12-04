import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { safetyEvents } from '@lingualife/database';
import type { AppContext } from '../app';
import { getOwnedSession } from './voice.routes';

const reportSchema = z.object({
  sessionId: z.string(),
  category: z.enum(['inappropriate', 'incorrect_information', 'harmful', 'other']),
  /** Optional short comment. The reported AI text is included only if the user chooses to. */
  comment: z.string().trim().max(1000).optional(),
  excerpt: z.string().trim().max(2000).optional(),
});

/** User reports of problematic AI responses (SPEC §87 abuse reporting, backlog E9-3). */
export function registerSafetyRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.post('/safety/reports', async (req, reply) => {
    const actor = await ctx.requireActor(req);
    const body = reportSchema.parse(req.body);
    const s = await getOwnedSession(ctx.db, actor, body.sessionId);
    await ctx.db.insert(safetyEvents).values({
      tenantId: s.tenantId,
      userId: actor.userId,
      sessionId: s.id,
      kind: 'user_report',
      severity: body.category === 'harmful' ? 'high' : 'medium',
      details: {
        category: body.category,
        comment: body.comment ?? null,
        excerpt: body.excerpt ?? null,
      },
    });
    return reply.status(201).send({ received: true });
  });
}
