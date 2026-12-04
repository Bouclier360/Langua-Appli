# Architecture — Phase 1

```
 Phone (Expo app)                       API (Fastify, Replit Reserved VM)          Providers
 ─────────────────                      ──────────────────────────────────          ─────────
 sign-in / onboarding ──HTTPS + cookie──▶ Better Auth, /v1/onboarding  ──▶ PostgreSQL
 Talk screen ─── POST /v1/voice/sessions ▶ checks: profile access, age flag,
                                           consents, daily allowance, concurrency,
                                           platform budget → builds prompt
                                           ── POST /v1/realtime/client_secrets ──▶ OpenAI
            ◀── { clientSecret (≈120 s), sdpUrl, maxDurationSeconds } ──
 Talk screen ═══ WebRTC audio + data channel (SDP via /v1/realtime/calls) ═══▶ OpenAI Realtime
 Talk screen ─── POST /v1/voice/sessions/:id/end (usage, latency) ──▶ usage + cost records
 Text screen ─── POST /v1/text/messages ──▶ prompt builder ──▶ Anthropic (Claude Haiku)
```

## Principles applied in code

- **Server-owned prompts.** `packages/conversation-engine` assembles instructions in a
  fixed priority order (platform policy, universal companion, Speak product, learner
  profile, correction policy, mode). Learner-provided text (topic, name) is sanitized and
  quoted as data. The client never sends instructions.
- **No permanent keys on devices.** The API mints an ephemeral Realtime client secret per
  session (`VOICE_CREDENTIAL_TTL_SECONDS`, default 120 s) with the session configuration
  locked in (instructions, voice, semantic VAD, transcription model).
- **Resource-based authorization.** Every route resolves the profile/session through
  tenant membership (`services/api/src/modules/access.ts`); foreign resources return 404.
- **Allowances count only server-measured time.** Voice duration is measured by the
  server between start and end, capped at the granted maximum. Sessions never ended are
  charged their full maximum when they expire. Client-reported token usage is stored as
  `client_reported` for cost estimation only.
- **Cost tracking.** `usage_records` + `cost_records` (always marked as estimates) priced
  from the `provider_price_tables` table; a platform-wide monthly budget blocks new
  sessions when reached.
- **Privacy defaults.** Audio is never stored. Transcripts are stored only if the learner
  turns `keepTranscripts` on. Conversation content is not logged. A pseudonymous
  `safety identifier` (salted hash) is sent to providers instead of the user id.
- **Simulation providers** let the whole flow run without AI keys in development; the API
  refuses to start with them when `NODE_ENV=production`.

## Companion mode

A one-tap mode for when the learner's hands and eyes are busy (working, driving). The
home screen button opens the voice screen with `mode=companion`, which starts the session
immediately. Differences from free talk:

- The server adds a COMPANION section to the prompt: short spoken turns, never ask the
  learner to look at or touch the screen, very light correction, stay quiet when the learner
  seems busy, refuse unsafe subjects, use the learner's saved topics.
- The session gets an `end_conversation` function: when the learner says "stop" or "bye",
  the AI says goodbye and calls it; the app ends the session when the goodbye has played.
- No subtitles or text on screen; the screen stays on.

**My topics.** The learner saves up to 20 subjects (title + optional details). Each one is
screened on the server before it is stored: a local keyword check (English and French)
followed by OpenAI's moderation model (`omni-moderation-latest`, free). Unsafe topics
(violence, sexual content, hate, self-harm, weapons, drugs, illegal activities) are refused;
only the categories are logged, not the text. If moderation is unavailable, topics are
refused (fail closed). Saved topics are injected into the prompt as quoted learner data.

Voice wake-up ("Hey Lingua") was considered and dropped by the owner as too complex
(2026-12-04): the companion starts with one tap.

## Interface language

The app interface is available in French and English (`apps/mobile/src/i18n`). By default
it follows the phone: French or English if the phone uses one of them, otherwise French in
French-speaking regions (for example Haiti, Senegal, Côte d'Ivoire) and English elsewhere.
The learner can choose another language on the sign-in screen or in Settings; the choice is
stored on the device and on the account (`user_preferences.ui_language`), so it follows them
to a new phone. The interface language is independent of the language being learned
(English) and of the native language used for English Rescue. The iOS microphone permission
text is translated too (`apps/mobile/locales`).

## Data model (Phase 1)

Better Auth tables (`user`, `session`, `account`, `verification`), then `tenants`,
`memberships`, `user_preferences`, `consents` (versioned), `learning_profiles`,
`products`, `subscription_plans`, `plan_entitlements`, `subscriptions`, `feature_flags`,
`companion_topics`, `conversation_sessions`, `conversation_turns`, `usage_records`, `cost_records`,
`provider_price_tables`, `safety_events`, `audit_events`. See
`packages/database/src/schema.ts`.

## API surface

| Method   | Path                                | Purpose                                                       |
| -------- | ----------------------------------- | ------------------------------------------------------------- |
| GET/POST | `/api/auth/*`                       | Better Auth (email + password)                                |
| GET      | `/v1/me`                            | User, onboarding state, profiles, enabled products            |
| POST     | `/v1/onboarding`                    | Creates tenant, profile, consents, default plan (adults only) |
| PATCH    | `/v1/profiles/:id/settings`         | Correction mode, speed, subtitles, transcripts                |
| PUT      | `/v1/me/ui-language`                | Interface language: `fr`, `en`, or `null` to follow the phone |
| PUT      | `/v1/me/last-product`               | Remembers the last product used                               |
| GET      | `/v1/quota?profileId=`              | Remaining voice seconds and text messages today               |
| POST     | `/v1/voice/sessions`                | Starts a voice session, returns an ephemeral credential       |
| POST     | `/v1/voice/sessions/:id/end`        | Ends it (idempotent), records usage, latency, cost            |
| POST     | `/v1/voice/sessions/:id/transcript` | Stores turns only if transcripts are enabled                  |
| POST     | `/v1/text/messages`                 | Text fallback turn                                            |
| GET/POST | `/v1/profiles/:id/topics`           | Companion topics ("My topics"), moderated before saving       |
| DELETE   | `/v1/profiles/:id/topics/:topicId`  | Deletes a topic                                               |
| POST     | `/v1/safety/reports`                | Learner reports a problematic AI response                     |
| DELETE   | `/v1/me`                            | Deletes the account and owned data (`{"confirm":"DELETE"}`)   |
| GET      | `/health`                           | Liveness                                                      |
