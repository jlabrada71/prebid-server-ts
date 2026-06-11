# Requirements: prebid-server-ts

**Defined:** 2026-06-10
**Core Value:** The server handles an OpenRTB2 auction request end-to-end with identical behavior to the Go reference implementation

## v1 Requirements

### Toolchain

- [x] **TOOL-01**: Project scaffolded with Node.js 26, TypeScript 5.x (strict, NodeNext, exactOptionalPropertyTypes, noUncheckedIndexedAccess), Fastify 5
- [ ] **TOOL-02**: Vitest configured as test runner with native ESM support (replaces Jest + ts-jest; no NODE_OPTIONS workaround needed) — ⚠ currently Jest
- [x] **TOOL-03**: HTTP mock library compatible with `got` v12+ (msw v2 or undici.MockPool — not nock, which doesn't intercept undici) — ⚠ nock in devDeps
- [x] **TOOL-04**: `tsc --noEmit` type-check runs independently of tests in CI

### Foundation

- [x] **FOUND-01**: `src/errortypes/` — all PBS error/warning classes (BadInput, Timeout, TmaxTimeout, BadServerResponse, etc.), Severity/ErrorCode/WarningCode enums, isWarning/fatalOnly/warningOnly/readCode utilities
- [x] **FOUND-02**: `src/util/uuid.ts` — UUID v4 generation wrapper
- [x] **FOUND-03**: `src/util/json.ts` — safeParseJSON / safeStringifyJSON helpers
- [x] **FOUND-04**: `src/openrtb_ext/bidders.ts` — BidderName type, all 263 bidder string constants, normalizeBidderName(), buildBidderMap()
- [x] **FOUND-05**: `src/openrtb_ext/bid.ts`, `request.ts`, `response.ts` — PBS extension types (ExtBid, NonBid, ExtRequest, ExtBidResponse, etc.)
- [x] **FOUND-06**: `src/config/` — Zod-schema-driven Configuration type, loadConfig(), loadBidderInfos() reading static/bidder-info/*.yaml

### Supporting Modules

- [x] **SUPP-01**: `src/currency/` — ECB rate fetch on configurable interval, in-memory cache, convert(from, to, amount) with 4-decimal rounding matching Go, stale-rate detection, shutdown() clearing interval
- [x] **SUPP-02**: `src/gdpr/` — TCF consent string parsing, isAllowed(vendorID, purpose), GVL vendor list loading with refresh, shutdown() clearing interval (uses @iabtcf/core ✓)
- [x] **SUPP-03**: `src/privacy/` — CCPA/GPP string parsing and enforcement matching Go's ActivityControl logic
- [x] **SUPP-04**: `src/usersync/` — syncer config loading from BidderInfos, iframe/redirect URL template building, uids cookie read/write with SameSite=None;Secure
- [x] **SUPP-05**: `src/stored_requests/` — fetch interface + in-memory implementation + filesystem-based fetcher
- [x] **SUPP-06**: `src/metrics/` — MetricsEngine interface + no-op implementation + Prometheus implementation via prom-client
- [x] **SUPP-07**: `src/analytics/` — AnalyticsRunner interface (logAuctionObject, logCookieSyncObject, logSetUIDObject, logAmpObject, logVideoObject) + no-op implementation
- [x] **SUPP-08**: `src/hooks/` — execution plan builder + stage runner mirroring Go's hooks.NewExecutionPlanBuilder; hooks are fire-and-forget (not awaited)
- [x] **SUPP-09**: `src/floors/` — price floor fetcher and per-bidder enforcement logic

### Exchange Engine

- [x] **EXCH-01**: `exchange.holdAuction()` implements full 10-step auction pipeline (split by bidder → GDPR → floors → fan-out → validate → bid adjustments → hooks → targeting → cache → response)
- [x] **EXCH-02**: Bidder fan-out uses Promise.allSettled() — all bidders called in parallel; one bidder failure does not block others
- [x] **EXCH-03**: AbortController signal for tmax enforcement threaded through every I/O call (got, stored_requests.fetch); timer cleared in finally block
- [x] **EXCH-04**: ext.errors and ext.seatnonbids populated from rejected allSettled results — bidder failures are never silently discarded ⚠ unverified (NullAdaptedBidder never rejects)
- [x] **EXCH-05**: ext.prebid.responsetimemillis populated per bidder with actual response time
- [x] **EXCH-06**: Targeting key generation with price granularity — bucket math uses Math.floor (not Math.round) to match Go exactly
- [x] **EXCH-07**: Win/view event URL generation in exchange response
- [x] **EXCH-08**: BidderAdapter interface defined — `buildRequests(bidRequest, requestContext)` + `interpretResponse(response, request)` contract

### Endpoints

- [x] **ENDP-01**: POST /openrtb2/auction — stored request merge order: parse → merge stored → merge defaults → validate → auction
- [x] **ENDP-02**: GET /openrtb2/amp — query-param driven, AMP-specific defaults, stored request merge
- [x] **ENDP-03**: POST /openrtb2/video — pod-based video auction
- [x] **ENDP-04**: POST /cookie_sync — syncer lookup with GDPR consent check
- [x] **ENDP-05**: GET /setuid — cookie write with analytics event
- [x] **ENDP-06**: GET /getuids — cookie read, returns all uids
- [x] **ENDP-07**: GET /status — static response from config (statusResponse field)
- [x] **ENDP-08**: GET /version — package version + git revision
- [x] **ENDP-09**: GET /info/bidders — full BidderInfo list
- [x] **ENDP-10**: GET /info/bidders/:bidderName — single bidder detail
- [x] **ENDP-11**: GET /bidders/params — bidder parameter JSON schemas from static/
- [x] **ENDP-12**: POST /vtrack — cache-based win tracking
- [x] **ENDP-13**: GET /event — win/view event firing
- [x] **ENDP-14**: GET /static/* — static file serving from static/ directory
- [x] **ENDP-15**: CORS configured with origin-reflection (not wildcard *) and allowCredentials:true for cookie sync
- [x] **ENDP-16**: HTTP 400 returned for BadInput errors; HTTP 500 for BadServer errors — never HTTP 200 with error body

### Adapters

- [x] **ADPT-01**: appnexus adapter — standard OpenRTB2 POST pattern against http://ib.adnxs.com/openrtb2
- [x] **ADPT-02**: rubicon adapter — XAPI-style request format (different bid request shape from standard OpenRTB2)

### Testing

- [ ] **TEST-01**: Vitest unit tests per module mirroring structure of Go *_test.go files ⚠ currently Jest
- [x] **TEST-02**: Go JSON fixture files (from exchange/exchangetest/, endpoints/openrtb2/sample-requests/) reused as Vitest test inputs and expected outputs ⚠ not yet verified
- [x] **TEST-03**: Integration tests spin up full Fastify server in-process, fire real HTTP requests, assert response shape and status codes ⚠ partial (auction + simple endpoints only)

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
| TOOL-01 | Phase 1 — Toolchain Bootstrap | Complete |
| TOOL-02 | Phase 1 — Toolchain Bootstrap | In Progress (Jest→Vitest migration pending) |
| TOOL-03 | Phase 1 — Toolchain Bootstrap | In Progress (nock→msw migration pending) |
| TOOL-04 | Phase 1 — Toolchain Bootstrap | Complete |
| FOUND-01 | Phase 2 — Foundation | Complete |
| FOUND-02 | Phase 2 — Foundation | Complete |
| FOUND-03 | Phase 2 — Foundation | Complete |
| FOUND-04 | Phase 2 — Foundation | Complete |
| FOUND-05 | Phase 2 — Foundation | Complete |
| FOUND-06 | Phase 2 — Foundation | Complete |
| SUPP-01 | Phase 3 — Supporting Modules | Complete |
| SUPP-02 | Phase 3 — Supporting Modules | Complete |
| SUPP-03 | Phase 3 — Supporting Modules | Complete |
| SUPP-04 | Phase 3 — Supporting Modules | Complete |
| SUPP-05 | Phase 3 — Supporting Modules | Complete |
| SUPP-06 | Phase 3 — Supporting Modules | Complete |
| SUPP-07 | Phase 3 — Supporting Modules | Complete |
| SUPP-08 | Phase 3 — Supporting Modules | Complete |
| SUPP-09 | Phase 3 — Supporting Modules | Complete |
| EXCH-01 | Phase 4 — Exchange Engine | Complete |
| EXCH-02 | Phase 4 — Exchange Engine | Complete |
| EXCH-03 | Phase 4 — Exchange Engine | Complete |
| EXCH-04 | Phase 4 — Exchange Engine | In Progress (unverified — needs failing adapter test) |
| EXCH-05 | Phase 4 — Exchange Engine | Complete |
| EXCH-06 | Phase 4 — Exchange Engine | Complete |
| EXCH-07 | Phase 4 — Exchange Engine | Complete |
| EXCH-08 | Phase 4 — Exchange Engine | Complete |
| TEST-02 | Phase 4 — Exchange Engine | Complete |
| ENDP-01 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-02 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-03 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-04 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-05 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-06 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-07 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-08 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-09 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-10 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-11 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-12 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-13 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-14 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-15 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ENDP-16 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ADPT-01 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| ADPT-02 | Phase 5 — Endpoints, Adapters, and Integration | Complete |
| TEST-01 | Phase 5 — Endpoints, Adapters, and Integration | In Progress (Jest→Vitest migration pending) |
| TEST-03 | Phase 5 — Endpoints, Adapters, and Integration | In Progress (partial — auction + simple endpoints only) |

**Coverage:**
- v1 requirements: 40 total
- Mapped to phases: 40 ✓
- Complete: 28
- In Progress / Unverified: 4 (TOOL-02, TOOL-03, EXCH-04, TEST-01, TEST-03)
- Pending: 8 (ENDP-02, ENDP-03, ENDP-11, ENDP-12, ENDP-13, ENDP-14, ADPT-01, ADPT-02, TEST-02)

**Note on TEST-02 placement:** Go fixture tests are placed in Phase 4 (Exchange Engine) because the exchange pipeline is the primary fixture test target. TEST-01 (unit tests per module) and TEST-03 (integration tests) are placed in Phase 5 as they require the full server to be assembled — but unit test files for each module are written alongside each module throughout phases 1-5.

---
*Requirements defined: 2026-06-10*
*Last updated: 2026-06-10 after roadmap creation*
