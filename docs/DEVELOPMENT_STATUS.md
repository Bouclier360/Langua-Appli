# Development status — Phase 1 (2026-12-04)

## Assumed decisions

The owner had not yet answered the Phase 0 decision list, so the code uses the
recommended defaults from `PHASE_0_PLAN.md` §4. Each one can be changed:

| ID  | Default used                                                                                                   | Where to change it                                    |
| --- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| D1  | Vertical slice: voice conversation + minimal foundation                                                        | scope                                                 |
| D2  | `gpt-realtime-2.1-mini`, voice `marin`                                                                         | `OPENAI_REALTIME_MODEL`, `OPENAI_REALTIME_VOICE`      |
| D3  | Direct WebRTC with ephemeral credentials                                                                       | ADR 003                                               |
| D4  | `claude-haiku-5-5` for text practice                                                                           | `ANTHROPIC_CHAT_MODEL`                                |
| D5  | Better Auth (email + password)                                                                                 | ADR 004                                               |
| D7  | Adults only; teen/child behind disabled feature flags                                                          | `feature_flags` table                                 |
| D8  | French as the first English Rescue language (others listed: ht, es, pt, de)                                    | `packages/language-packs`                             |
| D9  | 30 min/day/profile, 20 min/session, 1 concurrent session, 200 text messages/day, 100 USD/month platform budget | seed plan `speak_free`, `PLATFORM_MONTHLY_BUDGET_USD` |
| D12 | Transcripts off by default, opt-in per profile                                                                 | profile settings                                      |
| D14 | Placeholder identifiers `ai.lingualife.app`                                                                    | `apps/mobile/app.json`                                |
| D16 | Code and docs in English                                                                                       | —                                                     |

Still open: D6 (database region), D10 (developer accounts and API keys), D11, D13, D15
(error tracking: not wired), D17 (latency targets: measured, not enforced), D18, D19.

## Done

- Monorepo, CI (format, type-check, tests, dependency audit), Replit and Docker config.
- Database schema and first migration; idempotent seed (products, plan, flags, prices).
- API: auth, onboarding with versioned consents, settings, quotas, voice session
  lifecycle, text fallback, transcripts opt-in, safety reports, account deletion, audit
  events, usage and estimated cost, platform budget.
- Prompt builder with platform policy, gentle correction, English Rescue, patient
  turn-taking for beginners.
- Mobile app: sign-up/sign-in, onboarding (adult confirmation, consents, AI disclosure),
  home with remaining minutes, voice screen (WebRTC, listening/speaking indicator,
  subtitles, mute, stop-AI interruption, timer and hard stop, end on background), text
  practice, settings (correction mode, speed, subtitles, transcripts, sign-out, delete).

- Companion mode (added 2026-12-04 at the owner's request): one-tap start from the home
  screen, driving-safe prompt, end by voice, no on-screen text; "My topics" screen with
  server-side moderation of every topic.
- Bilingual interface (French / English), chosen from the phone's language and region,
  changeable in Settings and on the sign-in screen, saved on the account.

## Verified

- 61 automated tests pass: 26 API integration tests on real PostgreSQL, 11 prompt
  builder, 12 provider adapter and moderation, 12 mobile tests (voice events, language
  detection, French/English dictionaries complete).
- Real API server smoke test with cookie authentication as the Expo client sends it:
  sign-up, onboarding, voice session start/end, text message (simulation providers).
- Mobile JavaScript bundle builds for Android (`expo export`), and the native config
  resolves with the WebRTC plugin and microphone permission.

## Not verified yet

- **No real call to OpenAI or Anthropic** was made: no API keys were available and the
  development network was restricted. Request shapes follow the official documentation
  and are covered by mocked tests.
- **No run on a physical phone or emulator**: needs an EAS development build.
- Audio routing (speaker vs earpiece) and Bluetooth headsets on real devices.
- Whether an expired ephemeral credential ends an already-connected session (expected
  not to: the credential only authorizes the connection).
- Real latency figures (the app records end-of-speech → first-audio samples; p50/p90 are
  stored per session).

## Known limitations

- The server does not see voice conversation content (direct WebRTC). Moderation relies
  on the provider's safety systems and the server-built instructions; a server sideband
  connection is planned for Phase 2.
- Voice token usage is reported by the client and used only for cost estimates; the
  learner's allowance uses server-measured time.
- No email verification, password reset or social sign-in.
- No error tracking (Sentry) yet; no analytics.
- One profile per account in the app UI (the data model supports more).
- Consent texts are referenced by version only; the legal documents themselves are still
  to be written.
- pgvector is not used in Phase 1.
- Server error messages stay in English; the app shows its own translated message for
  each error code. Sign-in errors are shown as one generic translated message.
- The French translation was written by the developer and should be proofread by a
  native speaker before release.
- Companion mode needs the app to stay open with the screen on (for example on a car
  mount): locking the phone or switching to another app (such as a GPS app) ends the
  session. Keeping the conversation alive in the background needs native work (iOS
  background audio, Android foreground service) and is a later step.
- Companion sessions use the same daily allowance (30 min) and session limit (20 min).
- The keyword list for topics is deliberately short; the moderation model does most of the
  work. Topics are only moderated when saved; during the conversation the platform policy
  in the prompt keeps the AI away from unsafe subjects.
- The OpenAI moderation call and the `end_conversation` function were not tested against
  the real API (no key here); they follow the official documentation.
