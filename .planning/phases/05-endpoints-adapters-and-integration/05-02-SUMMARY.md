---
phase: 05-endpoints-adapters-and-integration
plan: "02"
subsystem: endpoints
tags: [endpoints, fastify, static-files, event-tracking, vtrack, bidder-params]
dependency_graph:
  requires:
    - "05-01"  # Vitest/msw toolchain migration
  provides:
    - GET /bidders/params
    - GET /static/*
    - GET /event
    - POST /vtrack
  affects:
    - src/router/index.ts
tech_stack:
  added:
    - "@fastify/static 9.1.3 — static file serving via plugin"
  patterns:
    - "async factory pattern — createBiddersParamsEndpoint reads static/bidder-params/ at startup"
    - "startup-time cache — pre-serialized JSON string returned on every GET /bidders/params"
    - "query param validation — missing required params return 400 { message } before any logic"
    - "1x1 PNG pixel — Buffer.from(base64) returned as image/png for analytics-enabled events"
    - "ESM __dirname via fileURLToPath — dirname(dirname(dirname(import.meta.url))) for project root"
key_files:
  created:
    - src/endpoints/bidder_params.ts
    - src/endpoints/events/event.ts
    - src/endpoints/events/vtrack.ts
  modified:
    - src/router/index.ts
    - test/integration/simple_endpoints.test.ts
decisions:
  - "vtrack returns stub { responses: [] } — no live prebid-cache integration in Phase 5 scope"
  - "event 204 path: any x != '1' returns 204 (no content), matching Go's analytics.Enabled check"
  - "bidder-params schemaDir resolved internally in createRouter via __rootDir — no new RouterDeps field needed"
metrics:
  duration: "14m 29s"
  completed_date: "2026-06-11"
  tasks_completed: 2
  tasks_total: 2
  files_created: 3
  files_modified: 2
---

# Phase 05 Plan 02: Simple Endpoints (bidder_params, event, vtrack, static) Summary

Implemented four simpler endpoints with no exchange dependency and wired them into the router with integration test coverage.

**One-liner:** Four lightweight endpoints (bidder-params startup cache, 1x1 PNG event pixel, vtrack stub, @fastify/static plugin) wired into router with 13 integration tests all passing.

## What Was Built

### Endpoint Files

**src/endpoints/bidder_params.ts**
- `createBiddersParamsEndpoint(schemaDir)` — async factory
- Reads all `.json` files from `static/bidder-params/` (263 bidder schemas) at startup
- Pre-serializes the combined object to a JSON string; returns it on every GET
- Response: 200 `Content-Type: application/json`

**src/endpoints/events/event.ts**
- `createEventEndpoint()` — synchronous factory
- Required query params: `t` (event type), `b` (bid ID), `a` (account ID)
- Missing any required param → 400 `{ message: 'missing required parameter: X' }`
- `?x=1` (analytics enabled) → 200 `image/png` with minimal 1x1 PNG pixel
- Any other `x` value (or absent) → 204 no content

**src/endpoints/events/vtrack.ts**
- `createVtrackEndpoint()` — synchronous factory, no external deps
- Required query param: `a` (account ID)
- Missing `?a=` → 400 `{ message: 'account id (a) is required query parameter' }`
- Valid request → 200 `{ responses: [] }` (Phase 5 stub)

### Router Updates (src/router/index.ts)

- Added `@fastify/static` plugin registered before routes with `root=static/`, `prefix='/static/'`
- ESM `__dirname` resolved via `fileURLToPath(import.meta.url)` + three `dirname()` calls to reach project root
- `schemaDir` resolved to `<rootDir>/static/bidder-params` internally — no new `RouterDeps` field required
- `createBiddersParamsEndpoint(schemaDir)` awaited at router startup, handler stored in `biddersParamsHandler`
- Added: `GET /bidders/params`, `GET /event`, `POST /vtrack`

### Integration Tests (test/integration/simple_endpoints.test.ts)

Four new `describe` blocks appended to existing test file (13 tests total, all passing):
- `GET /bidders/params` — 200 JSON with `appnexus` key present
- `GET /static/*` — 200 for `/static/index.html`
- `GET /event` — 400 missing t, 204 with t/b/a only, 200 PNG with x=1
- `POST /vtrack` — 400 missing account, 200 `{ responses: [] }` valid request

## Verification

```
npx vitest run test/integration/simple_endpoints.test.ts
→ 13 tests passed

npx vitest run test/integration/
→ 18 tests passed (2 test files)

npx tsc --noEmit
→ exit 0 (no errors)
```

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] POST /vtrack missing-account test needed Content-Type header**
- **Found during:** Task 2 — first test run
- **Issue:** `app.inject({ method: 'POST', url: '/vtrack', body: '{}' })` without `Content-Type: application/json` header causes Fastify to return 415 Unsupported Media Type before the handler is reached; the test expected 400
- **Fix:** Added `headers: { 'Content-Type': 'application/json' }` to the missing-account test inject call
- **Files modified:** `test/integration/simple_endpoints.test.ts`
- **Commit:** 056d88f

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| Task 1 | d647cf8 | feat(05-02): implement bidder_params, event, and vtrack endpoint files |
| Task 2 | 056d88f | feat(05-02): wire bidder_params, event, vtrack, and @fastify/static into router; add integration tests |

## Known Stubs

| Stub | File | Line | Reason |
|------|------|------|--------|
| `responses: []` always empty | src/endpoints/events/vtrack.ts | 19 | Phase 5 scope — no live prebid-cache integration; future plan will wire real cache client |

## Threat Flags

No new threat surface introduced beyond what was modeled in the plan's threat register.

## Self-Check: PASSED

Files exist:
- src/endpoints/bidder_params.ts — FOUND
- src/endpoints/events/event.ts — FOUND
- src/endpoints/events/vtrack.ts — FOUND
- src/router/index.ts (modified) — FOUND

Commits exist:
- d647cf8 — FOUND
- 056d88f — FOUND
