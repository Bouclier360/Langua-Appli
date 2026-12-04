# ADR 005 — Claude Haiku 5.5 for the text fallback

**Status:** accepted as default (decision D4) · **Date:** 2026-12-04

**Decision.** The text practice screen uses `claude-haiku-5-5` through the official
Anthropic SDK, with the same server-built prompt (text style), prompt caching on the system
prompt, low effort, and a pseudonymous `metadata.user_id`. The client keeps the
conversation and sends at most the last 20 turns.

**Consequences.** About 0.10 / 0.50 USD per million input/output tokens. Refusals are
logged as safety events and answered with a fixed polite message.
