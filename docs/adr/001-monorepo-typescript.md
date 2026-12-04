# ADR 001 — TypeScript monorepo (pnpm + Turborepo)

**Status:** accepted (Phase 1) · **Date:** 2026-12-04

**Context.** One team builds the mobile app, the API and shared logic. The SPEC asks for
shared contracts and a structure that runs on Replit.

**Decision.** A pnpm workspace with Turborepo. Internal packages are consumed as
TypeScript source (no build step); the API runs with `tsx`. `node-linker=hoisted` keeps
Expo/Metro compatible.

**Consequences.** Contracts (`@lingualife/shared`) are type-checked on both sides. The API
start-up cost of `tsx` is acceptable for Phase 1; a compiled build can be added later.
