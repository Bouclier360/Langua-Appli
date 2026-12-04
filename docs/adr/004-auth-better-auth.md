# ADR 004 — Better Auth for authentication

**Status:** accepted as default (decision D5) · **Date:** 2026-12-04

**Decision.** Better Auth (email + password, 30-day sessions) with the Drizzle adapter on
our PostgreSQL, the Expo plugin (cookie stored in SecureStore) and the bearer plugin (tests
and future web clients). Self-hosted, no per-user fee, data stays in our database.

**Consequences.** Social sign-in, email verification and password reset are not wired in
Phase 1 and need an email provider.
