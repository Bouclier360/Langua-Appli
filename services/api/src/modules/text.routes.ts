import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { buildSpeakSessionPrompt } from '@lingualife/conversation-engine';
import { conversationSessions, safetyEvents } from '@lingualife/database';
import { textMessageRequestSchema, type TextMessageResponse } from '@lingualife/shared';
import type { AppContext } from '../app';
import { notFound } from '../errors';
import {
  assertAgeBandEnabled,
  assertConsents,
  getAccessibleProfile,
  isFlagEnabled,
} from './access';
import { assertPlatformBudget, assertTextAllowance } from './quota';
import { recordEstimatedCost, recordUsage, type UsageContext } from './usage';
import { getOwnedSession, mapProviderError, safetyIdentifier } from './voice.routes';

const TEXT_SESSION_HOURS = 24;

/**
 * Text fallback (SPEC §12: "Text fallback"; §5: "Voice first, with text always available").
 * Conversation content is not stored server-side: the client sends recent turns.
 */
export function registerTextRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db, config } = ctx;

  app.post(
    '/text/messages',
    {
      config: {
        rateLimit: { max: config.NODE_ENV === 'test' ? 10_000 : 30, timeWindow: '1 minute' },
      },
    },
    async (req): Promise<TextMessageResponse> => {
      const actor = await ctx.requireActor(req);
      const body = textMessageRequestSchema.parse(req.body);
      const now = ctx.now();

      const profile = await getAccessibleProfile(db, actor, body.profileId);
      await assertAgeBandEnabled(db, profile.ageBand);
      await assertConsents(db, actor.userId, ['terms', 'privacy', 'ai_processing']);
      await assertTextAllowance(db, { tenantId: profile.tenantId, profileId: profile.id, now });
      await assertPlatformBudget(db, config.PLATFORM_MONTHLY_BUDGET_USD, now);

      const built = buildSpeakSessionPrompt(
        {
          channel: 'text',
          mode: 'free_talk',
          learner: {
            displayName: profile.displayName,
            ageBand: profile.ageBand as never,
            nativeLanguage: profile.nativeLanguage as never,
            selfReportedLevel: (profile.selfReportedLevel as never) ?? null,
            correctionMode: profile.correctionMode as never,
            speakingSpeed: profile.speakingSpeed,
          },
          targetLanguage: profile.targetLanguage as never,
          capabilities: { webRetrieval: await isFlagEnabled(db, 'speak.web_retrieval') },
        },
        ['adult', 'teen', 'child'],
      );

      const provider = ctx.chatProvider;
      const model = provider.id === 'simulation' ? 'simulation' : config.ANTHROPIC_CHAT_MODEL;

      let sessionId: string;
      if (body.sessionId) {
        const s = await getOwnedSession(db, actor, body.sessionId);
        if (s.profileId !== profile.id) throw notFound('Session');
        sessionId = s.id;
      } else {
        const [s] = await db
          .insert(conversationSessions)
          .values({
            tenantId: profile.tenantId,
            profileId: profile.id,
            userId: actor.userId,
            productId: 'speak',
            channel: 'text',
            mode: 'free_talk',
            provider: provider.id,
            model,
            promptVersion: built.promptVersion,
            status: 'active',
            maxDurationSeconds: TEXT_SESSION_HOURS * 3600,
            startedAt: now,
            expiresAt: new Date(now.getTime() + TEXT_SESSION_HOURS * 3600 * 1000),
          })
          .returning({ id: conversationSessions.id });
        sessionId = s!.id;
      }

      // Messages must alternate and start with the user.
      const history = body.history.slice(-20);
      while (history.length > 0 && history[0]!.role !== 'user') history.shift();

      let result;
      try {
        result = await provider.complete({
          model,
          system: built.instructions,
          messages: [...history, { role: 'user', content: body.message }],
          maxTokens: 1024,
          safetyIdentifier: safetyIdentifier(actor.userId, config.SAFETY_ID_SALT),
        });
      } catch (err) {
        mapProviderError(err);
      }

      const usageCtx: UsageContext = {
        tenantId: profile.tenantId,
        userId: actor.userId,
        profileId: profile.id,
        sessionId,
        productId: 'speak',
        feature: 'text_conversation',
        provider: result.provider,
        model,
      };
      const tokenLines = [
        { unit: 'text_input_tokens' as const, quantity: result.usage.inputTokens },
        { unit: 'cached_input_tokens' as const, quantity: result.usage.cachedInputTokens },
        { unit: 'text_output_tokens' as const, quantity: result.usage.outputTokens },
      ];
      await db.transaction(async (tx) => {
        await recordUsage(
          tx,
          usageCtx,
          [{ unit: 'text_messages', quantity: 1 }],
          'server_measured',
          now,
        );
        await recordUsage(tx, usageCtx, tokenLines, 'provider', now);
        await recordEstimatedCost(tx, usageCtx, tokenLines, now);
        if (result.refused) {
          await tx.insert(safetyEvents).values({
            tenantId: profile.tenantId,
            userId: actor.userId,
            sessionId,
            kind: 'provider_refusal',
            severity: 'low',
            details: { provider: result.provider },
          });
        }
      });

      const reply =
        result.refused || result.text.length === 0
          ? "I'm sorry, I can't help with that. Let's talk about something else — what would you like to discuss?"
          : result.text;

      await db
        .update(conversationSessions)
        .set({ expiresAt: new Date(now.getTime() + TEXT_SESSION_HOURS * 3600 * 1000) })
        .where(eq(conversationSessions.id, sessionId));

      return { sessionId, reply, provider: result.provider, model: result.model };
    },
  );
}
