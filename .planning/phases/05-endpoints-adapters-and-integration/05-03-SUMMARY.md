---
phase: 05-endpoints-adapters-and-integration
plan: "03"
subsystem: endpoints
tags: [endpoints, fastify, amp, video, stored-requests, openrtb2]
dependency_graph:
  requires:
    - "05-02"  # router wiring patterns, NoopRunner, NoopMetricsEngine
  provides:
    - GET /openrtb2/amp
    - POST /openrtb2/video
  affects:
    - src/router/index.ts
    - src/main.ts
tech_stack:
  added: []
  patterns:
    - "createAmpEndpoint factory — tag_id lookup in Fetcher.fetchRequests, AMP targeting defaults injection, AmpResponse shape"
    - "createVideoEndpoint factory — same pipeline as auction.ts, video defaults per imp, logVideoObject analytics"
    - "RouterDeps.storedRequests optional — defaults to empty InMemoryFetcher for backward-compatible router construction"
    - "Fetcher.fetchRequests(ids, impIds) — actual interface uses requestData Record<string,string>, not Map"
key_files:
  created:
    - src/endpoints/openrtb2/amp.ts
    - src/endpoints/openrtb2/video.ts
    - test/integration/amp.test.ts
    - test/integration/video.test.ts
  modified:
    - src/router/index.ts
    - src/main.ts
decisions:
  - "RouterDeps.storedRequests is optional (not required) — existing callers (simple_endpoints.test.ts) pass no storedRequests; default to InMemoryFetcher({},{},{}) keeps all 140 prior tests passing"
  - "amp.ts uses logAmpObject (not logAuctionObject) — Runner interface has logAmpObject with ampTargetingValues field; more semantically correct"
  - "Fetcher interface differs from plan spec — actual fetchRequests takes (ids: string[], impIds: string[]) returning FetchRequestsResult with requestData Record<string,string>; adapted accordingly"
metrics:
  duration: "2m 47s"
  completed_date: "2026-06-11"
  tasks_completed: 2
  tasks_total: 2
  files_created: 4
  files_modified: 2
---

# Phase 05 Plan 03: AMP and Video Endpoints Summary

Implemented GET /openrtb2/amp and POST /openrtb2/video endpoints with stored-request lookup and full exchange pipeline integration.

**One-liner:** AMP endpoint with tag_id stored-request lookup, targeting defaults injection, and AmpResponse shape; video endpoint mirroring auction pipeline with per-imp video defaults; both wired into router with 5 integration tests passing.

## What Was Built

### Endpoint Files

**src/endpoints/openrtb2/amp.ts**
- `createAmpEndpoint(deps: AmpEndpointDeps)` — Fastify GET handler
- `AmpEndpointDeps`: `{ exchange, adapterMap, storedRequests, analyticsRunner, metricsEngine, maxRequestSize }`
- Missing `?tag_id=` → 400 `{ message: 'AMP requests require an AMP tag_id' }`
- Unknown tag_id (not in stored requests map) → 400 `{ message: 'stored request not found' }`
- Injects AMP targeting defaults (`ext.prebid.targeting` + `ext.prebid.cache.bids`) if not already present
- Applies `?timeout=` override to `bidRequest.tmax` before auction
- Flattens `seatbid[].bid[].ext.prebid.targeting` into `Record<string,string>`
- Returns `AmpResponse: { targeting: Record<string,string>, ortb2: { ext: Record<string,unknown> } }`
- Calls `analyticsRunner.logAmpObject` with targeting values

**src/endpoints/openrtb2/video.ts**
- `createVideoEndpoint(deps: VideoEndpointDeps)` — Fastify POST handler
- `VideoEndpointDeps`: same fields as `AuctionEndpointDeps` (no storedRequests needed)
- Same request validation as auction.ts (`request.id` required, `request.imp` required)
- Applies video defaults: `imp.video = imp.video ?? { mimes: ['video/mp4'] }` for each imp
- Returns full `OrtbBidResponse` (not targeting subset — same shape as auction)
- Calls `analyticsRunner.logVideoObject` with response

### Router Updates (src/router/index.ts)

- Added imports: `createAmpEndpoint`, `createVideoEndpoint`, `Fetcher`, `InMemoryFetcher`
- `RouterDeps.storedRequests?: Fetcher` — optional field; defaults to `new InMemoryFetcher({},{},{})` in `createRouter` body
- Registered: `GET /openrtb2/amp` and `POST /openrtb2/video`

### main.ts

- Added `InMemoryFetcher` import
- Creates `const storedRequests = new InMemoryFetcher({}, {}, {})` and passes to `createRouter`

### Integration Tests

**test/integration/amp.test.ts** (3 tests):
- `returns 400 when tag_id is missing`
- `returns 400 when tag_id does not match a stored request`
- `returns 200 with targeting and ortb2 keys for a known tag_id`

**test/integration/video.test.ts** (2 tests):
- `returns 400 when request id is missing`
- `returns 200 with bid response for a valid video request`

## Verification

```
npx vitest run test/integration/amp.test.ts test/integration/video.test.ts
→ 5 tests passed

npx vitest run
→ 140 tests passed (23 test files)

npx tsc --noEmit
→ exit 0 (no errors)
```

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fetcher interface differs from plan spec**
- **Found during:** Task 1 implementation — reading src/stored_requests/index.ts
- **Issue:** Plan specified `fetchRequests(ids: string[]): Promise<Map<string, unknown>>` but the actual interface is `fetchRequests(requestIDs: string[], impIDs: string[]): Promise<FetchRequestsResult>` where `FetchRequestsResult.requestData` is `Record<string, string>` (JSON strings, not parsed objects). `InMemoryFetcher` also takes 3 constructor params `(requests, imps, responses)` not one.
- **Fix:** Adapted amp.ts to call `fetchRequests([tag_id], [])`, use `fetchResult.requestData[tag_id]` (string), then `JSON.parse()` it. Tests use `new InMemoryFetcher({ [STORED_REQUEST_ID]: STORED_REQUEST }, {}, {})`.
- **Files modified:** src/endpoints/openrtb2/amp.ts, test/integration/amp.test.ts, test/integration/video.test.ts

**2. [Rule 2 - Missing critical functionality] RouterDeps.storedRequests made optional**
- **Found during:** Task 2 — existing `simple_endpoints.test.ts` calls `createRouter` without `storedRequests`
- **Issue:** Making `storedRequests` required would break the 13 existing tests in `simple_endpoints.test.ts`
- **Fix:** Declared `storedRequests?: Fetcher` (optional) in `RouterDeps`; defaulted to `new InMemoryFetcher({}, {}, {})` inside `createRouter`. All 140 tests continue to pass.
- **Files modified:** src/router/index.ts

**3. [Rule 1 - Bug] amp.ts uses logAmpObject not logAuctionObject**
- **Found during:** Task 1 — reading src/analytics/index.ts
- **Issue:** Plan action said "call analyticsRunner.logAuctionObject" for amp.ts but the Runner interface has `logAmpObject(obj: AmpObject)` with `ampTargetingValues` field — semantically correct for AMP
- **Fix:** Used `logAmpObject` with `{ status, errors, startTime, auctionResponse, ampTargetingValues }`
- **Files modified:** src/endpoints/openrtb2/amp.ts

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| Task 1 | 63115d0 | feat(05-03): implement amp.ts and video.ts endpoint files |
| Task 2 | 02edfea | feat(05-03): wire AMP and video routes into router; add integration tests |

## Known Stubs

None — both endpoints are fully functional. AMP returns live auction targeting (empty when no bids win, which is expected with NullAdaptedBidder). Video returns a full bid response.

## Threat Flags

No new threat surface beyond the plan's threat register. `tag_id` is used only as a lookup key into `InMemoryFetcher` (read-only map); no injection risk.

## Self-Check: PASSED

Files exist:
- src/endpoints/openrtb2/amp.ts — FOUND
- src/endpoints/openrtb2/video.ts — FOUND
- test/integration/amp.test.ts — FOUND
- test/integration/video.test.ts — FOUND
- src/router/index.ts (modified) — FOUND
- src/main.ts (modified) — FOUND

Commits exist:
- 63115d0 — FOUND
- 02edfea — FOUND
