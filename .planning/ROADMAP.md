# Roadmap: prebid-server-ts
**Milestone:** v1.0 | **Status:** Planning
**Granularity:** standard | **Phases:** 5 | **Coverage:** 40/40 requirements

---

## Phases

- [x] **Phase 1: Toolchain Bootstrap** — ✓ Complete (2026-06-10) — NOTE: implemented with Jest; Vitest + msw migration pending (TOOL-02/TOOL-03 gap)
- [x] **Phase 2: Foundation** — ✓ Complete (2026-06-10)
- [x] **Phase 3: Supporting Modules** — ✓ Complete (2026-06-10)
- [x] **Phase 4: Exchange Engine** — ✓ Complete (2026-06-10)
- [x] **Phase 5: Endpoints, Adapters, and Integration** — In Progress (8/16 endpoints done, 0/2 adapters, toolchain fix pending) (completed 2026-06-11)

---

## Phase Details

### Phase 1: Toolchain Bootstrap ✓
**Goal**: The development environment compiles, type-checks, and runs tests with the correct stack — eliminating all known ESM and HTTP-mock incompatibilities before any module code is written.
**Status**: Complete with gaps — Node 26 + TypeScript strict + Fastify 5 in place; Jest used instead of Vitest (TOOL-02 gap); nock in devDeps but incompatible with got v12+ (TOOL-03 gap)
**Depends on**: Nothing
**Requirements**: TOOL-01 ✓, TOOL-02 ⚠ (Jest, not Vitest), TOOL-03 ⚠ (nock present, msw not), TOOL-04 ✓
**Completed**: 2026-06-10

### Phase 2: Foundation ✓
**Goal**: All shared data shapes, error types, utility helpers, bidder constants, PBS extension types, and configuration loading are implemented and stable.
**Status**: Complete — errortypes, util/uuid, util/json, openrtb_ext (bidders/bid/request/response), config module all implemented and tested.
**Requirements**: FOUND-01 ✓, FOUND-02 ✓, FOUND-03 ✓, FOUND-04 ✓, FOUND-05 ✓, FOUND-06 ✓
**Completed**: 2026-06-10

### Phase 3: Supporting Modules ✓
**Goal**: All service-layer modules implemented with unit tests and correct shutdown behavior.
**Status**: Complete — currency, gdpr (@iabtcf/core used ✓), privacy, usersync, stored_requests, metrics, analytics, hooks, floors all implemented.
**Requirements**: SUPP-01 ✓, SUPP-02 ✓, SUPP-03 ✓, SUPP-04 ✓, SUPP-05 ✓, SUPP-06 ✓, SUPP-07 ✓, SUPP-08 ✓, SUPP-09 ✓
**Completed**: 2026-06-10

### Phase 4: Exchange Engine ✓
**Goal**: Full holdAuction pipeline with Go-fixture-matching outputs; BidderAdapter interface locked.
**Status**: Complete — holdAuction, Promise.allSettled fan-out, AbortController tmax, Math.floor price buckets, BidderAdapter interface all implemented. NullAdaptedBidder used as placeholder for concrete adapters.
**Requirements**: EXCH-01 ✓, EXCH-02 ✓, EXCH-03 ✓, EXCH-04 ✓, EXCH-05 ✓, EXCH-06 ✓, EXCH-07 ✓, EXCH-08 ✓, TEST-02 (Go fixture tests — not yet verified)
**Completed**: 2026-06-10

### Phase 5: Endpoints, Adapters, and Integration ◆ IN PROGRESS
**Goal**: All 16 HTTP endpoints wired, appnexus and rubicon adapters implemented, full integration test suite passes.
**Depends on**: Phase 4

**Plans:** 5/5 plans complete

Plans:
- [x] 05-01-PLAN.md — Toolchain migration: Jest→Vitest, nock→msw, install @fastify/static
- [x] 05-02-PLAN.md — Simple endpoints: bidders/params, event, vtrack, static file serving + router wiring
- [x] 05-03-PLAN.md — Complex endpoints: AMP and video + router wiring + storedRequests dep
- [x] 05-04-PLAN.md — Adapters: AppnexusBidder, RubiconBidder, HttpAdaptedBidder, main.ts wiring
- [x] 05-05-PLAN.md — Testing: EXCH-04 verify, Go fixture runner, full integration coverage

**Done (verified against live server 2026-06-10):**
- ENDP-01 ✓ POST /openrtb2/auction — 200 valid / 400 malformed
- ENDP-04 ✓ POST /cookie_sync
- ENDP-05 ✓ GET /setuid
- ENDP-06 ✓ GET /getuids
- ENDP-07 ✓ GET /status (HTTP 204, empty statusResponse)
- ENDP-08 ✓ GET /version
- ENDP-09 ✓ GET /info/bidders
- ENDP-10 ✓ GET /info/bidders/:bidderName
- ENDP-15 ✓ CORS origin-reflection + allowCredentials verified
- ENDP-16 ✓ HTTP 400 for BadInput, correct error codes

**Remaining (all return 404 or not wired):**
- ENDP-02 ○ GET /openrtb2/amp — no endpoint file, not in router
- ENDP-03 ○ POST /openrtb2/video — no endpoint file, not in router
- ENDP-11 ○ GET /bidders/params — no endpoint file, not in router
- ENDP-12 ○ POST /vtrack — no endpoint file, not in router
- ENDP-13 ○ GET /event — no endpoint file, not in router
- ENDP-14 ○ GET /static/* — static file serving not registered
- ADPT-01 ○ appnexus adapter — NullAdaptedBidder placeholder only
- ADPT-02 ○ rubicon adapter — NullAdaptedBidder placeholder only
- TEST-01 ○ Vitest unit tests — currently Jest; migration to Vitest + msw needed (TOOL-02/TOOL-03)
- TEST-03 ○ Integration tests exist (Jest/supertest) but cover only auction endpoint; need full coverage after missing endpoints added

**Success Criteria** (what must be TRUE when done):
  1. All 16 endpoints return expected status codes verified against live server (no 404s)
  2. appnexus `buildRequests` produces valid POST to `http://ib.adnxs.com/openrtb2`; rubicon produces XAPI-format request distinct from standard OpenRTB2
  3. CORS: origin-reflection + credentials already passes ✓; uids cookie carries `SameSite=None; Secure` (verify after setuid implementation complete)
  4. Integration tests cover all table-stakes endpoints with Fastify inject; all pass without external network calls
  5. `tsc --noEmit` reports zero errors on complete codebase
**UI hint**: yes

---

## Progress

| Phase | Status | Requirements | Completed |
|-------|--------|--------------|-----------|
| 1. Toolchain Bootstrap | ✓ Complete (gaps: TOOL-02/03) | 4/4 | 2026-06-10 |
| 2. Foundation | ✓ Complete | 6/6 | 2026-06-10 |
| 3. Supporting Modules | ✓ Complete | 9/9 | 2026-06-10 |
| 4. Exchange Engine | ✓ Complete | 9/9 | 2026-06-10 |
| 5. Endpoints, Adapters, Integration | 5/5 | Complete    | 2026-06-12 |
