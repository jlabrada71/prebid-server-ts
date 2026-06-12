# prebid-server-ts

## What This Is

A TypeScript port of `prebid-server-go` — a production-grade OpenRTB2 auction server. Designed as a drop-in behavioral replacement with full parity on core routes and auction engine, while unlocking Node.js ecosystem advantages (JS-native adapters, Node tooling, team expertise).

## Core Value

The server handles an OpenRTB2 auction request end-to-end with identical behavior to the Go reference implementation — same request validation, same auction logic, same response shape.

## Requirements

### Validated

- [x] Project toolchain bootstrapped (Node 26 LTS, TypeScript 5.x strict, Fastify 5, Zod 3, Vitest) — Phase 1
- [x] Foundation modules implemented (errortypes, utils, openrtb_ext types, config) — Phase 2
- [x] Supporting modules implemented (currency, GDPR, privacy, usersync, analytics, stored requests, metrics, hooks, floors) — Phase 3
- [x] Exchange engine implemented with full auction pipeline — Phase 4
- [x] All core endpoints implemented (openrtb2/auction, amp, video, cookie_sync, setuid, getuids, status, version, info/bidders, vtrack, event) — Phase 5
- [x] BidderAdapter interface defined — Phase 5
- [x] appnexus and rubicon adapter implementations — Phase 5
- [x] Go JSON fixture tests pass against TypeScript server — Phase 5
- [x] Integration test suite with live HTTP requests — Phase 5

### Active

(None — all v1.0 requirements delivered)

### Out of Scope

- All other bidder adapters (260+ others) — deferred; appnexus + rubicon sufficient to validate adapter contract
- Deployment infrastructure — environment TBD after code correctness established
- Admin/debug UI — not part of core server parity

## Context

- **Reference implementation**: `prebid-server-go` — the Go server is the source of truth for behavior
- **Migration approach**: Package-mirrored modules — each Go package maps 1:1 to a TypeScript module under `src/<package>/`
- **Concurrency model**: Go's goroutine-per-bidder fan-out → `Promise.allSettled()` per bidder
- **Validation**: Zod schemas at HTTP boundary (replaces Go's struct tags + AJV); `z.infer<>` provides compile-time types
- **Static assets**: `static/bidder-info/*.yaml` and `static/bidder-params/` copied from Go repo unchanged
- **Test strategy**: Reuse Go's JSON fixture files as Jest inputs; integration tests spin up Fastify in-process

## Constraints

- **Tech stack**: Node.js 26 LTS, TypeScript 5.x (strict, NodeNext), Fastify 5, Zod 3 — decided upfront in migration design
- **Behavioral parity**: TypeScript server must produce identical responses to Go for all covered routes — Go fixtures are the test oracle
- **No global singletons**: All state flows through the Router object (mirrors Go's design)
- **ESM**: Native ESM modules — relative imports with `.js` extension

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Package-mirrored modules (Option A) | 1:1 mapping from Go packages makes parity verification tractable | Confirmed — all 5 phases use `src/<package>/` mirroring |
| Zod for validation instead of Fastify AJV | Preserves Go server's granular per-field error reporting | Confirmed — Zod at HTTP boundary throughout |
| Promise.allSettled() for bidder fan-out | Closest behavioral equivalent to Go's goroutine-per-bidder | Confirmed — exchange engine uses allSettled + error collection |
| appnexus + rubicon as initial adapters | Covers core adapter patterns without porting all 260+ adapters | Confirmed — both implemented; adapter contract validated |
| Vitest over Jest | Native ESM + Node 26 TypeScript strip; eliminates NODE_OPTIONS workaround | Adopted in Phase 5 Wave 1 — 222 tests passing |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-06-12 after Phase 5 completion — all v1.0 requirements delivered; 222 tests passing (27 files), tsc clean*
