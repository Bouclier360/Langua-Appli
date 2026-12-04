# Test plan — Phase 1

## Automated (run in CI)

`pnpm test` runs:

- `services/api/test/api.test.ts` (PostgreSQL required): auth, onboarding (minors
  refused, consents required), voice sessions (no permanent key returned, server-measured
  duration, idempotent end, concurrency limit, expiry charging, daily limit, provider
  failure), transcripts opt-in, tenant isolation, malformed ids, text fallback, teen flag,
  account deletion.
- `packages/conversation-engine`: prompt order, policy priority, data quoting, age gate,
  turn-taking.
- `packages/ai-engine`: OpenAI client-secret request body and headers, Anthropic adapter,
  errors.
- `apps/mobile/src/voice`: Realtime event handling (latency, subtitles, usage without
  double counting cached tokens).

## Manual, on a phone (acceptance for Phase 1)

Prerequisites: API on Replit with real keys, development build installed.

1. Create an account, complete onboarding as an adult with French as native language.
2. Start a conversation; the partner greets you within about 2 seconds.
3. Speak a sentence with a mistake ("Yesterday I goed to the market"): the partner
   answers naturally and recasts gently.
4. Say a sentence in French: the partner helps you say it in English.
5. Interrupt the partner while it speaks: it stops and listens.
6. Mute, then unmute; check the indicator.
7. Put the app in the background: the session ends; the minutes left on the home screen
   decrease by the time spoken.
8. Run a session to the time limit (set a short `maxSessionSeconds` in the plan for the
   test): it stops on its own.
9. Turn airplane mode on mid-session: an error is shown and the session ends.
10. Text practice: send a message, get a reply.
11. My topics: add "Talking to customers at work" (accepted), then an unsafe topic
    (refused with a clear message, nothing saved).
12. Companion: tap "Start companion" on the home screen; the partner greets you without
    any other tap and brings up a saved topic. Say "bye, stop": it says goodbye and the
    session ends by itself. Check nothing on screen needs to be read.
13. Turn transcripts on, have a conversation, check `conversation_turns` in the database;
    turn them off and check nothing new is stored.
14. Delete the account: you are signed out and the data is gone.
15. Language: with the phone in French, the app opens in French; with the phone in
    English, in English. Change it in Settings: every screen switches at once. Sign in on
    a second phone: the chosen language follows you.

Record for each run: device, OS, network, median and p90 latency from
`conversation_sessions`, estimated cost from `cost_records`.
