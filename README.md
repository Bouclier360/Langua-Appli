# LinguaLife AI — Talk. Learn. Master.

AI language-learning platform. **Phase 1** delivers _LinguaLife Speak_: a free voice
conversation in English, on mobile, with a patient AI partner.

The full product specification is in [`docs/SPEC.md`](docs/SPEC.md); the Phase 0 analysis
(requirements, architecture, providers, decisions, backlog) is in
[`docs/PHASE_0_PLAN.md`](docs/PHASE_0_PLAN.md).

## Repository layout

| Path                           | What it is                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile`                  | Expo (React Native) app: sign-in, onboarding, Speak voice screen, one-tap companion mode, my topics, text practice, settings |
| `services/api`                 | Fastify API: auth (Better Auth), onboarding, consents, quotas, voice sessions, text fallback, usage & cost                   |
| `packages/shared`              | Zod API contracts and domain enums shared by app and API                                                                     |
| `packages/database`            | Drizzle schema, migrations, seed data (PostgreSQL)                                                                           |
| `packages/conversation-engine` | Server-side prompt builder (platform policy → companion → Speak → learner data)                                              |
| `packages/ai-engine`           | Provider adapters: OpenAI Realtime (ephemeral credentials), Anthropic (text), simulation                                     |
| `packages/language-packs`      | Target/native language data (English pack in Phase 1)                                                                        |
| `packages/config`              | Shared TypeScript config                                                                                                     |

## Quick start (local)

Requirements: Node 22.12+, pnpm 10, PostgreSQL 16 (or Docker).

```bash
pnpm install
```

```bash
docker compose up -d
```

```bash
cp .env.example .env
```

Fill in `.env` (at least `BETTER_AUTH_SECRET` and `SAFETY_ID_SALT`; for development without
AI keys, set `VOICE_PROVIDER=simulation` and `CHAT_PROVIDER=simulation`). Then:

```bash
pnpm dev
```

The API applies migrations and seed data on start and listens on port 3000
(`GET /health`).

### Mobile app

Voice uses WebRTC, which needs a **development build** (it does not run in Expo Go).

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

```bash
cd apps/mobile && npx eas build --profile development --platform android
```

Then install the build on a device and run `pnpm dev:mobile`. See
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Checks

```bash
pnpm format:check && pnpm typecheck && pnpm test
```

API integration tests need a PostgreSQL database in `TEST_DATABASE_URL`
(default `postgres://postgres@127.0.0.1:54329/lingualife_test`).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Replit setup](docs/REPLIT_SETUP.md)
- [Deployment (API + mobile builds)](docs/DEPLOYMENT.md)
- [Development status, assumed decisions, known limitations](docs/DEVELOPMENT_STATUS.md)
- [Test plan](docs/TEST_PLAN.md)
- [Architecture decision records](docs/adr/)

## Security

Never commit secrets. Provider keys live only in server environment variables (Replit
Secrets). The mobile app never receives a permanent provider key: it gets a short-lived
voice credential minted by the API per session.
