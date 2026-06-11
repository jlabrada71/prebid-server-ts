---
phase: 05-endpoints-adapters-and-integration
plan: "04"
subsystem: adapters
tags: [adapters, appnexus, rubicon, got, msw, http, openrtb2]
dependency_graph:
  requires:
    - "05-03"  # router wiring patterns; NullAdaptedBidder placeholder in main.ts
  provides:
    - AppnexusBidder (ADPT-01): batches up to 10 imps per POST to ib.adnxs.com/openrtb2
    - RubiconBidder (ADPT-02): one request per imp, HTTP Basic Auth XAPI credentials
    - HttpAdaptedBidder: wraps any Bidder with got.post HTTP calls + Promise.allSettled
    - msw intercepts got v14 at network layer (TOOL-03 confirmed)
  affects:
    - src/exchange/bidder.ts
    - src/main.ts
tech_stack:
  added: []
  patterns:
    - "AppnexusBidder.makeRequests: slice imps into MAX_IMPS_PER_REQUEST=10 batches; append ?member_id=X from ext.prebid.bidder.appnexus.member"
    - "RubiconBidder.makeRequests: one RequestData per imp; Authorization Basic base64(user:pass); strip ext+cur from body"
    - "HttpAdaptedBidder: TypedBid → PbsOrtbBid conversion with dealPriority=0, dealTierSatisfied=false defaults"
    - "got.post with ...(headers !== undefined ? { headers } : {}) spread to satisfy exactOptionalPropertyTypes"
    - "msw setupServer() per test file (not shared singleton) for isolation with onUnhandledRequest: 'error'"
key_files:
  created:
    - src/adapters/appnexus/index.ts
    - src/adapters/rubicon/index.ts
    - test/unit/adapters/appnexus.test.ts
    - test/unit/adapters/rubicon.test.ts
    - test/unit/adapters/http_adapted_bidder.test.ts
  modified:
    - src/exchange/bidder.ts
    - src/main.ts
decisions:
  - "HttpAdaptedBidder converts TypedBid to PbsOrtbBid with zero-value defaults (dealPriority=0, dealTierSatisfied=false, generatedBidID='') — exchange.ts only reads bid.bid and bid.bidType in the current targeting path so defaults are safe"
  - "got.post headers spread with conditional to satisfy TypeScript exactOptionalPropertyTypes — avoids passing undefined as Headers type"
  - "msw test uses fresh setupServer() rather than shared test/mocks/node.ts singleton — keeps test self-contained and proves isolation"
  - "BidderInfo.endpoint falls back to hardcoded URL when empty string (Zod schema defaults missing field to '')"
metrics:
  duration: "3m 34s"
  completed_date: "2026-06-11"
  tasks_completed: 3
  tasks_total: 3
  files_created: 5
  files_modified: 2
---

# Phase 05 Plan 04: AppnexusBidder, RubiconBidder, and HttpAdaptedBidder Summary

Implemented the two concrete adapter classes and the HTTP wrapper that replaces NullAdaptedBidder for appnexus and rubicon in main.ts, with msw HTTP-layer interception confirmed for got v14.

**One-liner:** AppnexusBidder with 10-imp batching and member_id URL param, RubiconBidder with per-imp requests and HTTP Basic Auth XAPI credentials, HttpAdaptedBidder wrapping both via got.post with Promise.allSettled, TypeScript strict clean, msw intercepts got v14 confirmed.

## What Was Built

### Adapter Files

**src/adapters/appnexus/index.ts**
- `AppnexusBidder implements Bidder`
- `makeRequests`: groups `request.imp` into batches of 10; appends `?member_id=X` to URL when any imp has `ext.prebid.bidder.appnexus.member`; each batch becomes one RequestData with POST, `Content-Type: application/json`
- `makeBids`: status 204 → empty response; status >= 400 → error; JSON.parse in try/catch; bid type detected from `bid.ext.prebid.type === 'video'` else `'banner'`

**src/adapters/rubicon/index.ts**
- `RubiconBidder implements Bidder`
- Constructor takes `(endpointURL, xapiUsername, xapiPassword)`
- `makeRequests`: returns one RequestData per imp; strips `ext` and `cur` from body; sets `Authorization: Basic <base64(user:pass)>`, `Content-Type: application/json;charset=utf-8`, `Accept: application/json`
- `makeBids`: same 204/4xx/parse pattern; all bids type as `'banner'`

### Exchange/bidder.ts Updates

**HttpAdaptedBidder class added** (appended after NullAdaptedBidder):
- Constructor: `(bidder: Bidder, endpointURL: string)`
- `requestBid`: calls `bidder.makeRequests`, fires `got.post` per RequestData with AbortSignal, collects via `Promise.allSettled`, calls `bidder.makeBids` on each response
- Converts `TypedBid[]` → `PbsOrtbBid[]` with required fields defaulted
- `got` and `Bidder` imports added at top of file

### main.ts Updates

`buildAdapterMap` updated:
- `appnexus` → `new HttpAdaptedBidder(new AppnexusBidder(), endpoint)`
- `rubicon` → `new HttpAdaptedBidder(new RubiconBidder(endpoint, xapiUser, xapiPass), endpoint)`
- All other bidders still use `NullAdaptedBidder` as fallback
- xapi credentials read from `BidderInfo` YAML via passthrough fields; default to `''` when absent

### Unit Tests

**test/unit/adapters/appnexus.test.ts** (11 tests):
- Single imp → 1 request; 11 imps → 2 requests (10+1); empty imps → 0 requests
- member_id appended to URL; body contains correct imp count
- status 204 → empty; status 400/500 → error; valid JSON → parsed bids; invalid JSON → error
- video bidType detected from `ext.prebid.type`

**test/unit/adapters/rubicon.test.ts** (11 tests):
- 2 imps → 2 requests; each request has 1 imp; Authorization Basic header correct
- ext/cur stripped; Content-Type and Accept headers set; empty imps → 0 requests
- status 204 → empty; status 400 → error; valid JSON → parsed bids; invalid JSON → error

**test/unit/adapters/http_adapted_bidder.test.ts** (1 test — TOOL-03 proof):
- Fresh `setupServer({ onUnhandledRequest: 'error' })` — any real network call fails loudly
- msw handler for `http://ib.adnxs.com/openrtb2` returns `{ id: 'r1', seatbid: [] }`
- `requestBid` completes without error; `seatBids` is array; `errors` is empty
- Confirms msw intercepts got v14 POST calls at the Node.js network layer

## Verification

```
npx vitest run test/unit/adapters/
→ 23 tests passed (3 test files)

npx vitest run
→ 163 tests passed (26 test files)

npx tsc --noEmit
→ exit 0 (no errors)
```

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] TypeScript exactOptionalPropertyTypes: headers undefined not assignable to got Headers type**
- **Found during:** Task 1 — `npx tsc --noEmit` after writing HttpAdaptedBidder
- **Issue:** `got.post({ headers: rd.headers })` where `rd.headers` is `Record<string,string> | undefined` fails because got's `OptionsInit` has `exactOptionalPropertyTypes` — `undefined` is not assignable to `Headers`
- **Fix:** Used conditional spread `...(rd.headers !== undefined ? { headers: rd.headers } : {})` to only include headers when defined
- **Files modified:** src/exchange/bidder.ts

**2. [Rule 1 - Bug] TypeScript exactOptionalPropertyTypes: bidMeta optional field**
- **Found during:** Task 1 — `npx tsc --noEmit` after writing HttpAdaptedBidder
- **Issue:** `bidMeta: tb.bidMeta` where `tb.bidMeta` is `Record<string,unknown> | undefined` is not assignable to `PbsOrtbBid.bidMeta?: Record<string,unknown>` with exactOptionalPropertyTypes
- **Fix:** Used conditional spread `...(tb.bidMeta !== undefined ? { bidMeta: tb.bidMeta } : {})`
- **Files modified:** src/exchange/bidder.ts

**3. [Rule 1 - Bug] TypeScript implicit any on nested ext access chains**
- **Found during:** Task 1 — appnexus/index.ts ext chain `?.['prebid']?.['bidder']?.['appnexus']` produced TS7053 because intermediary type becomes `{}`
- **Fix:** Broke chain into sequential typed casts: `extPrebid`, `extBidder`, `appnexusExt` each explicitly cast to `Record<string,unknown> | undefined`
- **Files modified:** src/adapters/appnexus/index.ts

**4. [Rule 2 - Missing critical functionality] BidderInfo.endpoint empty string fallback**
- **Found during:** Task 2 — BidderInfo schema defaults missing `endpoint` to `''` (empty string, not undefined)
- **Issue:** Plan spec showed `info.endpoint ?? 'http://...'` but since Zod default is `''` not `undefined`, the nullish coalescing never triggers
- **Fix:** Used `info.endpoint !== '' ? info.endpoint : 'http://...'` for correct fallback behavior
- **Files modified:** src/main.ts

## Known Stubs

None — AppnexusBidder and RubiconBidder are fully functional adapters. HttpAdaptedBidder fires real HTTP calls (intercepted by msw in tests). main.ts wires both adapters with live endpoints from bidder-info YAML config.

## Threat Flags

No new threat surface beyond the plan's threat register. All STRIDE mitigations from the plan were implemented:
- T-05-04-01: Authorization header built from YAML config values, never from request params
- T-05-04-02: Both adapters wrap JSON.parse in try/catch; errors returned in errors[] array
- T-05-04-03: AbortSignal from exchange tmax controller threaded through got.post(signal) in HttpAdaptedBidder
- T-05-04-04: member_id accepted as non-secret publisher identifier

## Self-Check: PASSED

Files exist:
- src/adapters/appnexus/index.ts — FOUND
- src/adapters/rubicon/index.ts — FOUND
- src/exchange/bidder.ts (modified) — FOUND
- src/main.ts (modified) — FOUND
- test/unit/adapters/appnexus.test.ts — FOUND
- test/unit/adapters/rubicon.test.ts — FOUND
- test/unit/adapters/http_adapted_bidder.test.ts — FOUND

Commits exist:
- 6df0e62 — feat(05-04): implement AppnexusBidder, RubiconBidder, and HttpAdaptedBidder
- 6d9bb33 — feat(05-04): wire concrete adapters in main.ts; add appnexus and rubicon unit tests
- 7d811ad — test(05-04): prove msw intercepts got v14 HTTP calls via HttpAdaptedBidder (TOOL-03)
