# Roadmap: prebid-server-ts
**Milestone:** v1.0 | **Status:** Planning
**Granularity:** standard | **Phases:** 5 | **Coverage:** 40/40 requirements

---

## Phases

- [ ] **Phase 1: Toolchain Bootstrap** — Resolve nock/ESM incompatibilities; configure Node 26, TypeScript strict, Vitest, and HTTP mock library before any module work begins
- [ ] **Phase 2: Foundation** — Implement errortypes, util, openrtb_ext types, and config; lock all shared data shapes and conventions used by every upstream layer
- [ ] **Phase 3: Supporting Modules** — Build all leaf-level service modules (currency, GDPR, privacy, usersync, stored requests, metrics, analytics, hooks, floors) with unit tests
- [ ] **Phase 4: Exchange Engine** — Implement the full 10-step holdAuction pipeline, bidder fan-out, tmax enforcement, targeting, and Go fixture validation
- [ ] **Phase 5: Endpoints, Adapters, and Integration** — Wire all HTTP endpoints, implement appnexus and rubicon adapters, and validate the full server with integration tests

---

## Phase Details

### Phase 1: Toolchain Bootstrap
**Goal**: The development environment compiles, type-checks, and runs tests with the correct stack — eliminating all known ESM and HTTP-mock incompatibilities before any module code is written.
**Depends on**: Nothing
**Requirements**: TOOL-01, TOOL-02, TOOL-03, TOOL-04
**Success Criteria** (what must be TRUE):
  1. `npm run build` (or `tsc --noEmit`) completes with zero errors on a clean checkout
  2. `npm test` runs a trivial Vitest smoke test without NODE_OPTIONS workarounds or experimental flags
  3. A Vitest test that mocks an HTTP call via msw v2 or undici.MockPool intercepts the request correctly — no real network traffic leaves the machine
  4. `tsc --noEmit` runs as a separate CI step independent of the test runner and reports type errors without executing any test
**Plans**: TBD

### Phase 2: Foundation
**Goal**: All shared data shapes, error types, utility helpers, bidder constants, PBS extension types, and configuration loading are implemented and stable — every upstream module can import from these without risk of churn.
**Depends on**: Phase 1
**Requirements**: FOUND-01, FOUND-02, FOUND-03, FOUND-04, FOUND-05, FOUND-06
**Success Criteria** (what must be TRUE):
  1. All PBS error/warning classes (BadInput, Timeout, BadServerResponse, etc.) are importable and carry correct severity, ErrorCode, and WarningCode values
  2. `loadConfig()` reads a YAML/JSON config file and produces a fully typed, Zod-validated Configuration object; invalid config throws a descriptive error at startup
  3. `loadBidderInfos()` reads every `static/bidder-info/*.yaml` file and returns a map keyed by BidderName with correct snake_case field access
  4. `normalizeBidderName()` correctly maps case-variant strings to canonical BidderName constants for all 263 bidders
  5. `safeParseJSON` and `safeStringifyJSON` handle malformed input without throwing; UUID v4 output passes RFC 4122 format validation
**Plans**: TBD

### Phase 3: Supporting Modules
**Goal**: All service-layer modules — currency conversion, GDPR/TCF, CCPA/GPP privacy, user sync, stored requests, metrics, analytics, hooks, and price floors — are implemented with unit tests and correct shutdown behavior.
**Depends on**: Phase 2
**Requirements**: SUPP-01, SUPP-02, SUPP-03, SUPP-04, SUPP-05, SUPP-06, SUPP-07, SUPP-08, SUPP-09
**Success Criteria** (what must be TRUE):
  1. `currency.convert("USD", "EUR", 1.0)` returns a value matching Go's 4-decimal rounding; stale-rate detection triggers when the ECB fetch has not refreshed within the configured interval; `shutdown()` stops the polling interval (Jest/Vitest does not hang after tests)
  2. `gdpr.isAllowed(vendorID, purpose)` returns false for a consent string that excludes that vendor/purpose, and true for one that includes it; GVL vendor list loads and refreshes; `shutdown()` stops the refresh interval
  3. `privacy.enforceActivityControl()` (CCPA/GPP) produces the same allow/block decisions as the Go ActivityControl logic for the same input strings
  4. `usersync` builds correct iframe and redirect URL templates from BidderInfo config; the uids cookie written to the response carries `SameSite=None; Secure` attributes
  5. `metrics` Prometheus implementation registers counters that are readable via prom-client's `register.metrics()` without error; no-op implementation satisfies the MetricsEngine interface without throwing
**Plans**: TBD

### Phase 4: Exchange Engine
**Goal**: The full holdAuction pipeline is implemented — bidder fan-out with tmax enforcement, GDPR filtering, bid validation, price floor enforcement, targeting key generation, and response assembly — and produces outputs that match Go's JSON fixture files.
**Depends on**: Phase 3
**Requirements**: EXCH-01, EXCH-02, EXCH-03, EXCH-04, EXCH-05, EXCH-06, EXCH-07, EXCH-08, TEST-02
**Success Criteria** (what must be TRUE):
  1. The BidderAdapter interface (`buildRequests` / `interpretResponse`) is defined and enforced by TypeScript; a stub adapter that satisfies the interface compiles without error
  2. `holdAuction()` calls all bidders via `Promise.allSettled()` in parallel; a bidder that rejects does not prevent other bidders' bids from appearing in the response
  3. When tmax elapses, the AbortController signal cancels in-flight `got` calls; no socket remains open after the auction resolves; the timed-out bidder appears in `ext.errors`
  4. `ext.prebid.responsetimemillis` is populated with per-bidder actual elapsed time (not zero, not a fixed value)
  5. Targeting keys generated by `holdAuction` for a known bid price match the bucket values produced by the Go reference fixtures (Math.floor rounding verified against at least one fixture file)
**Plans**: TBD

### Phase 5: Endpoints, Adapters, and Integration
**Goal**: All 16 HTTP endpoints are wired and return correct status codes; appnexus and rubicon adapters produce valid bid requests; and the full server passes integration tests using Go's JSON fixtures as the oracle.
**Depends on**: Phase 4
**Requirements**: ENDP-01, ENDP-02, ENDP-03, ENDP-04, ENDP-05, ENDP-06, ENDP-07, ENDP-08, ENDP-09, ENDP-10, ENDP-11, ENDP-12, ENDP-13, ENDP-14, ENDP-15, ENDP-16, ADPT-01, ADPT-02, TEST-01, TEST-03
**Success Criteria** (what must be TRUE):
  1. `POST /openrtb2/auction` with a well-formed request returns HTTP 200 with a valid OpenRTB2 BidResponse; a malformed request returns HTTP 400 (never HTTP 200 with an error body); a server-side failure returns HTTP 500
  2. CORS responses to a credentialed request from an arbitrary origin reflect that origin in `Access-Control-Allow-Origin` (not `*`) and include `Access-Control-Allow-Credentials: true`; `POST /cookie_sync` and `GET /setuid` correctly read and write the uids cookie with `SameSite=None; Secure`
  3. The appnexus adapter's `buildRequests` produces a POST body targeting `http://ib.adnxs.com/openrtb2` that passes appnexus's published OpenRTB2 parameter schema; the rubicon adapter produces the XAPI-format request shape distinct from standard OpenRTB2
  4. Integration tests spin up the full Fastify server in-process, send live HTTP requests to all table-stakes endpoints (`/openrtb2/auction`, `/status`, `/info/bidders`, `/bidders/params`), and all assertions pass without external network calls
  5. All Vitest unit test files covering every `src/` module run to completion with zero failures; `tsc --noEmit` in CI reports zero errors on the complete codebase
**Plans**: TBD
**UI hint**: yes

---

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Toolchain Bootstrap | 0/? | Not started | - |
| 2. Foundation | 0/? | Not started | - |
| 3. Supporting Modules | 0/? | Not started | - |
| 4. Exchange Engine | 0/? | Not started | - |
| 5. Endpoints, Adapters, and Integration | 0/? | Not started | - |
