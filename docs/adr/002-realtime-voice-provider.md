# ADR 002 — OpenAI Realtime (`gpt-realtime-2.1-mini`) for voice

**Status:** accepted as default, pending owner confirmation (decision D2) · **Date:** 2026-12-04

**Context.** Phase 1 needs low-latency speech-to-speech in English with interruption
(barge-in) and patient turn-taking for beginners. Options compared in
`PHASE_0_PLAN.md` §3: OpenAI Realtime (mini and full), Gemini Live, ElevenLabs Agents,
cascaded STT→LLM→TTS.

**Decision.** `gpt-realtime-2.1-mini`, voice `marin`, semantic VAD (`low` eagerness for
pre-A1 to A2 learners), input transcription with `gpt-4o-mini-transcribe` for subtitles.
The model is configurable (`OPENAI_REALTIME_MODEL`) and the provider sits behind the
`VoiceSessionProvider` interface.

**Consequences.** Estimated cost about 0.015 USD per conversation minute without history, 0.02–0.03 USD with the history of a 10–15 minute session (see plan §3.2).
Provider lock-in is limited to `packages/ai-engine/src/openai-realtime.ts` and the mobile
transport `apps/mobile/src/voice/openai-webrtc.ts`.
