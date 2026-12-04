import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { fromNodeHeaders } from 'better-auth/node';
import { ZodError } from 'zod';
import type { ChatProvider, VoiceSessionProvider, ContentModerator } from '@lingualife/ai-engine';
import type { Database } from '@lingualife/database';
import { createAuth, type Auth } from './auth';
import type { AppConfig } from './config';
import { ApiHttpError } from './errors';
import type { Actor } from './modules/access';
import { registerAccountRoutes } from './modules/account.routes';
import { registerVoiceRoutes } from './modules/voice.routes';
import { registerTextRoutes } from './modules/text.routes';
import { registerSafetyRoutes } from './modules/safety.routes';
import { registerTopicRoutes } from './modules/topics.routes';

export interface AppDeps {
  config: AppConfig;
  db: Database;
  voiceProvider: VoiceSessionProvider;
  chatProvider: ChatProvider;
  /** Screens learner-provided topics before they are saved. */
  moderator: ContentModerator;
  /** Injectable clock for tests. */
  now?: () => Date;
}

export interface AppContext extends Required<AppDeps> {
  auth: Auth;
  requireActor: (req: FastifyRequest) => Promise<Actor>;
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { config } = deps;
  const app = Fastify({
    logger:
      config.NODE_ENV === 'test'
        ? false
        : {
            level: config.LOG_LEVEL,
            // Never log credentials or conversation content (SPEC §85).
            redact: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers["set-cookie"]',
              'res.headers["set-auth-token"]',
            ],
          },
    trustProxy: true,
    bodyLimit: 256 * 1024,
  });

  // Must be set before routes are registered so every plugin context inherits it.
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ApiHttpError) {
      return reply.status(err.status).send({ error: { code: err.code, message: err.message } });
    }
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'validation_failed',
          message: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '),
        },
      });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status === 429) {
      return reply
        .status(429)
        .send({ error: { code: 'rate_limited', message: 'Too many requests.' } });
    }
    if (status && status >= 400 && status < 500) {
      return reply
        .status(status)
        .send({ error: { code: 'validation_failed', message: (err as Error).message } });
    }
    req.log.error({ err }, 'Unhandled error');
    return reply
      .status(500)
      .send({ error: { code: 'internal_error', message: 'Something went wrong on our side.' } });
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: config.trustedOrigins.length > 0 ? config.trustedOrigins : false,
    credentials: true,
    exposedHeaders: ['set-auth-token'],
  });
  await app.register(rateLimit, {
    max: config.NODE_ENV === 'test' ? 10_000 : 120,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      statusCode: 429,
      error: { code: 'rate_limited', message: 'Too many requests. Please slow down.' },
    }),
  });

  const auth = createAuth(deps.db, config);

  // Better Auth handles everything under /api/auth/* (sign-up, sign-in, sessions…).
  app.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    async handler(req, reply) {
      const url = new URL(req.url, config.BETTER_AUTH_URL);
      const init: RequestInit = { method: req.method, headers: fromNodeHeaders(req.headers) };
      if (req.body !== undefined && req.method !== 'GET') init.body = JSON.stringify(req.body);
      const response = await auth.handler(new Request(url, init));
      reply.status(response.status);
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'set-cookie') reply.header(key, value);
      });
      const cookies = response.headers.getSetCookie();
      if (cookies.length > 0) reply.header('set-cookie', cookies);
      return reply.send(response.body ? await response.text() : null);
    },
  });

  const requireActor = async (req: FastifyRequest): Promise<Actor> => {
    const result = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!result) throw new ApiHttpError('unauthorized', 'Please sign in.');
    return { userId: result.user.id, email: result.user.email, name: result.user.name };
  };

  const ctx: AppContext = {
    ...deps,
    now: deps.now ?? (() => new Date()),
    auth,
    requireActor,
  };

  app.get('/health', async () => ({ status: 'ok' }));

  await app.register(
    async (v1) => {
      registerAccountRoutes(v1, ctx);
      registerVoiceRoutes(v1, ctx);
      registerTextRoutes(v1, ctx);
      registerSafetyRoutes(v1, ctx);
      registerTopicRoutes(v1, ctx);
    },
    { prefix: '/v1' },
  );

  return app;
}
