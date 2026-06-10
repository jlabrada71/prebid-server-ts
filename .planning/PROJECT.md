# prebid-server-ts

## What This Is

A TypeScript port of `prebid-server-go` — a production-grade OpenRTB2 auction server. Designed as a drop-in behavioral replacement with full parity on core routes and auction engine, while unlocking Node.js ecosystem advantages (JS-native adapters, Node tooling, team expertise).

## Core Value

The server handles an OpenRTB2 auction request end-to-end with identical behavior to the Go reference implementation — same request validation, same auction logic, same response shape.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Project toolchain bootstrapped (Node 26 LTS, TypeScript 5.x strict, Fastify 5, Zod 3, Jest)
- [ ] Foundation modules implemented (errortypes, utils, openrtb_ext types, config)
- [ ] Supporting modules implemented (currency, GDPR, privacy, usersync, analytics, stored requests, metrics, hooks, floors)
- [ ] Exchange engine implemented with full auction pipeline
- [ ] All core endpoints implemented (openrtb2/auction, amp, video, cookie_sync, setuid, getuids, status, version, info/bidders, vtrack, event)
- [ ] BidderAdapter interface defined
- [ ] appnexus and rubicon adapter implementations
- [ ] Go JSON fixture tests pass against TypeScript server
- [ ] Integration test suite with live HTTP requests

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
| Package-mirrored modules (Option A) | 1:1 mapping from Go packages makes parity verification tractable | — Pending |
| Zod for validation instead of Fastify AJV | Preserves Go server's granular per-field error reporting | — Pending |
| Promise.allSettled() for bidder fan-out | Closest behavioral equivalent to Go's goroutine-per-bidder | — Pending |
| appnexus + rubicon as initial adapters | Covers core adapter patterns without porting all 260+ adapters | — Pending |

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
*Last updated: 2026-06-10 after initialization*
