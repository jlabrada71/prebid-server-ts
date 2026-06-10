# Requirements: prebid-server-ts

**Defined:** 2026-06-10
**Core Value:** The server handles an OpenRTB2 auction request end-to-end with identical behavior to the Go reference implementation

## v1 Requirements

### Toolchain

- [ ] **TOOL-01**: Project scaffolded with Node.js 26, TypeScript 5.x (strict, NodeNext, exactOptionalPropertyTypes, noUncheckedIndexedAccess), Fastify 5
- [ ] **TOOL-02**: Vitest configured as test runner with native ESM support (replaces Jest + ts-jest; no NODE_OPTIONS workaround needed)
- [ ] **TOOL-03**: HTTP mock library compatible with `got` v12+ (msw v2 or undici.MockPool — not nock, which doesn't intercept undici)
- [ ] **TOOL-04**: `tsc --noEmit` type-check runs independently of tests in CI

### Foundation

- [ ] **FOUND-01**: `src/errortypes/` — all PBS error/warning classes (BadInput, Timeout, TmaxTimeout, BadServerResponse, etc.), Severity/ErrorCode/WarningCode enums, isWarning/fatalOnly/warningOnly/readCode utilities
- [ ] **FOUND-02**: `src/util/uuid.ts` — UUID v4 generation wrapper
- [ ] **FOUND-03**: `src/util/json.ts` — safeParseJSON / safeStringifyJSON helpers
- [ ] **FOUND-04**: `src/openrtb_ext/bidders.ts` — BidderName type, all 263 bidder string constants, normalizeBidderName(), buildBidderMap()
- [ ] **FOUND-05**: `src/openrtb_ext/bid.ts`, `request.ts`, `response.ts` — PBS extension types (ExtBid, NonBid, ExtRequest, ExtBidResponse, etc.)
- [ ] **FOUND-06**: `src/config/` — Zod-schema-driven Configuration type, loadConfig(), loadBidderInfos() reading static/bidder-info/*.yaml

### Supporting Modules

- [ ] **SUPP-01**: `src/currency/` — ECB rate fetch on configurable interval, in-memory cache, convert(from, to, amount) with 4-decimal rounding matching Go, stale-rate detection, shutdown() clearing interval
- [ ] **SUPP-02**: `src/gdpr/` — TCF consent string parsing, isAllowed(vendorID, purpose), GVL vendor list loading with refresh, shutdown() clearing interval (uses @iabtcf/core — confirm before implementation)
- [ ] **SUPP-03**: `src/privacy/` — CCPA/GPP string parsing and enforcement matching Go's ActivityControl logic
- [ ] **SUPP-04**: `src/usersync/` — syncer config loading from BidderInfos, iframe/redirect URL template building, uids cookie read/write with SameSite=None;Secure
- [ ] **SUPP-05**: `src/stored_requests/` — fetch interface + in-memory implementation + filesystem-based fetcher
- [ ] **SUPP-06**: `src/metrics/` — MetricsEngine interface + no-op implementation + Prometheus implementation via prom-client
- [ ] **SUPP-07**: `src/analytics/` — AnalyticsRunner interface (logAuctionObject, logCookieSyncObject, logSetUIDObject, logAmpObject, logVideoObject) + no-op implementation
- [ ] **SUPP-08**: `src/hooks/` — execution plan builder + stage runner mirroring Go's hooks.NewExecutionPlanBuilder; hooks are fire-and-forget (not awaited)
- [ ] **SUPP-09**: `src/floors/` — price floor fetcher and per-bidder enforcement logic

### Exchange Engine

- [ ] **EXCH-01**: `exchange.holdAuction()` implements full 10-step auction pipeline (split by bidder → GDPR → floors → fan-out → validate → bid adjustments → hooks → targeting → cache → response)
- [ ] **EXCH-02**: Bidder fan-out uses Promise.allSettled() — all bidders called in parallel; one bidder failure does not block others
- [ ] **EXCH-03**: AbortController signal for tmax enforcement threaded through every I/O call (got, stored_requests.fetch); timer cleared in finally block
- [ ] **EXCH-04**: ext.errors and ext.seatnonbids populated from rejected allSettled results — bidder failures are never silently discarded
- [ ] **EXCH-05**: ext.prebid.responsetimemillis populated per bidder with actual response time
- [ ] **EXCH-06**: Targeting key generation with price granularity — bucket math uses Math.floor (not Math.round) to match Go exactly
- [ ] **EXCH-07**: Win/view event URL generation in exchange response
- [ ] **EXCH-08**: BidderAdapter interface defined — `buildRequests(bidRequest, requestContext)` + `interpretResponse(response, request)` contract

### Endpoints

- [ ] **ENDP-01**: POST /openrtb2/auction — stored request merge order: parse → merge stored → merge defaults → validate → auction
- [ ] **ENDP-02**: GET /openrtb2/amp — query-param driven, AMP-specific defaults, stored request merge
- [ ] **ENDP-03**: POST /openrtb2/video — pod-based video auction
- [ ] **ENDP-04**: POST /cookie_sync — syncer lookup with GDPR consent check
- [ ] **ENDP-05**: GET /setuid — cookie write with analytics event
- [ ] **ENDP-06**: GET /getuids — cookie read, returns all uids
- [ ] **ENDP-07**: GET /status — static response from config (statusResponse field)
- [ ] **ENDP-08**: GET /version — package version + git revision
- [ ] **ENDP-09**: GET /info/bidders — full BidderInfo list
- [ ] **ENDP-10**: GET /info/bidders/:bidderName — single bidder detail
- [ ] **ENDP-11**: GET /bidders/params — bidder parameter JSON schemas from static/
- [ ] **ENDP-12**: POST /vtrack — cache-based win tracking
- [ ] **ENDP-13**: GET /event — win/view event firing
- [ ] **ENDP-14**: GET /static/* — static file serving from static/ directory
- [ ] **ENDP-15**: CORS configured with origin-reflection (not wildcard *) and allowCredentials:true for cookie sync
- [ ] **ENDP-16**: HTTP 400 returned for BadInput errors; HTTP 500 for BadServer errors — never HTTP 200 with error body

### Adapters

- [ ] **ADPT-01**: appnexus adapter — standard OpenRTB2 POST pattern against http://ib.adnxs.com/openrtb2
- [ ] **ADPT-02**: rubicon adapter — XAPI-style request format (different bid request shape from standard OpenRTB2)

### Testing

- [ ] **TEST-01**: Vitest unit tests per module mirroring structure of Go *_test.go files
- [ ] **TEST-02**: Go JSON fixture files (from exchange/exchangetest/, endpoints/openrtb2/sample-requests/) reused as Vitest test inputs and expected outputs
- [ ] **TEST-03**: Integration tests spin up full Fastify server in-process, fire real HTTP requests, assert response shape and status codes

## v2 Requirements

### Runtime / Deployment
- **DEPL-01**: Docker image / Kubernetes deployment configuration
- **DEPL-02**: Load testing + performance validation against Go server

### Additional Adapters
- **ADPT-03+**: Remaining 260+ bidder adapters — open to community contribution once BidderAdapter interface is stable
- **ADPT-NATIVE**: Native-only adapter (e.g., triplelift_native) to validate native ad pattern

### Privacy / Compliance
- **PRIV-01**: OpenRTB 2.6 GPP fields (`regs.gpp`, `regs.gpp_sid`) — US state law compliance
- **PRIV-02**: `bid.mtype` alongside `bid.ext.prebid.type`

### Infrastructure
- **INFRA-01**: Prometheus metrics endpoint exposed and documented

## Out of Scope

| Feature | Reason |
|---------|--------|
| Admin/debug UI | Not part of core server behavioral parity |
| All bidder adapters beyond appnexus + rubicon | 260+ adapters; deferred to community contribution after interface stable |
| Deployment infrastructure | Environment TBD after code correctness established |
| OpenRTB 2.6 GPP (`regs.gpp`) | Deferred — important for US compliance but not blocking parity test |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| TOOL-01 | Phase 1 — Toolchain Bootstrap | Pending |
| TOOL-02 | Phase 1 — Toolchain Bootstrap | Pending |
| TOOL-03 | Phase 1 — Toolchain Bootstrap | Pending |
| TOOL-04 | Phase 1 — Toolchain Bootstrap | Pending |
| FOUND-01 | Phase 2 — Foundation | Pending |
| FOUND-02 | Phase 2 — Foundation | Pending |
| FOUND-03 | Phase 2 — Foundation | Pending |
| FOUND-04 | Phase 2 — Foundation | Pending |
| FOUND-05 | Phase 2 — Foundation | Pending |
| FOUND-06 | Phase 2 — Foundation | Pending |
| SUPP-01 | Phase 3 — Supporting Modules | Pending |
| SUPP-02 | Phase 3 — Supporting Modules | Pending |
| SUPP-03 | Phase 3 — Supporting Modules | Pending |
| SUPP-04 | Phase 3 — Supporting Modules | Pending |
| SUPP-05 | Phase 3 — Supporting Modules | Pending |
| SUPP-06 | Phase 3 — Supporting Modules | Pending |
| SUPP-07 | Phase 3 — Supporting Modules | Pending |
| SUPP-08 | Phase 3 — Supporting Modules | Pending |
| SUPP-09 | Phase 3 — Supporting Modules | Pending |
| EXCH-01 | Phase 4 — Exchange Engine | Pending |
| EXCH-02 | Phase 4 — Exchange Engine | Pending |
| EXCH-03 | Phase 4 — Exchange Engine | Pending |
| EXCH-04 | Phase 4 — Exchange Engine | Pending |
| EXCH-05 | Phase 4 — Exchange Engine | Pending |
| EXCH-06 | Phase 4 — Exchange Engine | Pending |
| EXCH-07 | Phase 4 — Exchange Engine | Pending |
| EXCH-08 | Phase 4 — Exchange Engine | Pending |
| TEST-02 | Phase 4 — Exchange Engine | Pending |
| ENDP-01 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-02 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-03 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-04 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-05 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-06 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-07 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-08 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-09 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-10 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-11 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-12 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-13 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-14 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-15 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ENDP-16 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ADPT-01 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| ADPT-02 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| TEST-01 | Phase 5 — Endpoints, Adapters, and Integration | Pending |
| TEST-03 | Phase 5 — Endpoints, Adapters, and Integration | Pending |

**Coverage:**
- v1 requirements: 40 total
- Mapped to phases: 40
- Unmapped: 0 ✓

**Note on TEST-02 placement:** Go fixture tests are placed in Phase 4 (Exchange Engine) because the exchange pipeline is the primary fixture test target. TEST-01 (unit tests per module) and TEST-03 (integration tests) are placed in Phase 5 as they require the full server to be assembled — but unit test files for each module are written alongside each module throughout phases 1-5.

---
*Requirements defined: 2026-06-10*
*Last updated: 2026-06-10 after roadmap creation*
