# ADR 003 — Direct WebRTC from the phone with ephemeral credentials

**Status:** accepted as default (decision D3) · **Date:** 2026-12-04

**Context.** Relaying audio through our server adds latency and server load (Replit VM).
The SPEC forbids exposing permanent provider keys to clients.

**Decision.** The API mints a short-lived client secret (`POST /v1/realtime/client_secrets`)
with the full session configuration, including server-built instructions. The phone
connects directly to OpenAI over WebRTC (`react-native-webrtc`), exchanging SDP with
`/v1/realtime/calls`.

**Consequences.** Lowest latency and no audio through our servers. The server cannot see
the conversation in real time: duration is measured by the server between start and end
calls, unreported sessions are charged their maximum, and token usage reported by the
client is used for cost estimation only. A server sideband connection for moderation and
exact usage is a Phase 2 item (see `DEVELOPMENT_STATUS.md`).
