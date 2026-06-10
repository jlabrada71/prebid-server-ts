# Project State

## Project Reference
See: .planning/PROJECT.md (updated 2026-06-10)

**Core value:** The server handles an OpenRTB2 auction request end-to-end with identical behavior to the Go reference implementation — same request validation, same auction logic, same response shape.
**Current focus:** Phase 1

## Status
Phase 1 of 5 | Planning

## Current Position
- **Phase:** 1 — Toolchain Bootstrap
- **Plan:** None started
- **State:** Not started

```
[Phase 1 ··········] [Phase 2 ··········] [Phase 3 ··········] [Phase 4 ··········] [Phase 5 ··········]
```

## Performance Metrics
- Phases complete: 0/5
- Requirements mapped: 40/40
- Requirements complete: 0/40

## Decisions
(empty — populated during execution)

## Todos
(none)

## Blockers
(none)

## Accumulated Context

### Key Constraints (from research)
- Vitest replaces Jest — no NODE_OPTIONS workaround needed for ESM
- HTTP mock: msw v2 or undici.MockPool only — nock does not intercept got v12+ (undici backend)
- @iabtcf/core likely replaces @iabtechlab/consent-string — verify on npm before starting SUPP-02
- got v14 has soft deprecation signal — document undici as migration path after load testing
- Node.js 26 is Current (not LTS until Oct 2026) — switch to Node 24 LTS if production ships before then

### Architecture Invariants
- Strict layer ordering: toolchain → foundation → supporting modules → exchange → endpoints/adapters
- No global singletons — all state flows through the Router object
- Zod at HTTP boundary only — do not re-validate inside exchange or modules
- AbortController signal must be threaded through every I/O path (got, stored_requests.fetch, hooks)
- All phases are sequential (parallelization: false per config)

## Session Continuity
- Last updated: 2026-06-10
- Next action: Begin Phase 1 planning (`/gsd-plan-phase 1`)
