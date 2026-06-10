# Features Research: prebid-server-ts

**Domain:** OpenRTB2 auction server (prebid-server port)
**Researched:** 2026-06-10
**Sources:** Project plans 1–4, migration design spec, domain knowledge of prebid-server-go behavior and publisher integration patterns

---

## Table Stakes (must have for production)

These are the features a publisher or SSP integration team will test on day one. Missing or wrong behavior in any of these causes the integration to be declared broken.

### 1. Core Auction Endpoints

| Endpoint | Method | Criticality | Complexity |
|----------|--------|-------------|------------|
| `/openrtb2/auction` | POST | Mandatory | High |
| `/openrtb2/amp` | GET | Mandatory for AMP publishers | Medium |
| `/openrtb2/video` | POST | Mandatory for video | High |
| `/cookie_sync` | POST | Mandatory for user sync | Medium |
| `/setuid` | GET | Mandatory for user sync | Medium |
| `/getuids` | GET | Mandatory for Prebid.js integration | Low |
| `/status` | GET | Mandatory for load balancer health checks | Low |
| `/version` | GET | Mandatory for ops/monitoring | Low |
| `/info/bidders` | GET | Required by Prebid.js server-to-server module | Low |
| `/info/bidders/:name` | GET | Required by Prebid.js server-to-server module | Low |
| `/bidders/params` | GET | Required for bid param validation by Prebid.js | Low |
| `/vtrack` | POST | Required for video creative win tracking | Medium |
| `/event` | GET | Required for win/impression tracking | Medium |
| `/static/*` | GET | Required for serving bidder-params schemas | Low |

**Why this ordering matters:** `/openrtb2/auction` is the only endpoint that must work perfectly before anything else matters. `/status` must return 200 before a load balancer will route any traffic at all. `/info/bidders` and `/bidders/params` are called by Prebid.js at initialization, not per-auction, but Prebid.js will refuse to use the server if they fail.

### 2. Auction Pipeline Behaviors (all mandatory)

**Request parsing and validation**
- OpenRTB 2.5 request schema enforcement with per-field error messages (not just "invalid request")
- Stored request merging: `ext.prebid.storedrequest.id` merges a pre-configured request fragment before validation
- Default request merging: host-level defaults applied after stored request
- `imp[].ext.prebid.storedrequest.id` merges stored imp fragments per-impression
- Request size enforcement (`maxRequestSize` config) — returns 400 if exceeded
- `tmax` enforcement: the auction must abort and return partial results when tmax is exceeded, not hang

**Bidder fan-out**
- One sub-request per bidder, fired in parallel
- Each bidder gets a filtered view of the request (only its own `imp.ext` params passed through)
- Bidder timeouts honored individually — a slow bidder must not block the response
- Bid adjustments applied per-bidder (multiplied against returned CPM)
- Currency conversion applied when bidder returns bids in non-USD currency

**Response construction**
- `seatbid` array with one entry per bidder that returned bids
- `ext.prebid.responsetimemillis` — per-bidder timing is required by Prebid.js
- `ext.errors` — per-bidder error messages required for debugging
- `ext.warnings` — non-fatal warnings (e.g., privacy enforcement, floor rejection)
- `ext.debug.httpcalls` when debug mode enabled — complete request/response for each bidder call
- `ext.debug.resolvedRequest` — the merged request after stored/default merge, for debug

**Targeting (required when `ext.prebid.targeting` is set)**
- `hb_pb` / `hb_pb_{bidder}` — price bucket using configured price granularity
- `hb_bidder` / `hb_bidder_{bidder}` — bidder name
- `hb_size` / `hb_size_{bidder}` — WxH string from bid dimensions
- `hb_deal` / `hb_deal_{bidder}` — deal ID when present
- `hb_cache_id` / `hb_cache_id_{bidder}` — Prebid Cache ID when caching is enabled
- Standard price granularity presets: `low`, `med`, `high`, `auto`, `dense` (exact bucket boundaries must match Go)
- Custom price granularity with arbitrary ranges must work

**Non-bid tracking**
- `ext.seatnonbids` populated for every imp where a bidder participated but did not return a bid
- Status codes: 100 (error), 101 (timeout), 301 (below floor), 304 (below deal floor) at minimum
- This is required for reporting pipelines — publishers need to know why bids were not returned

### 3. User Sync

- Cookie `uids` (base64-encoded JSON with `tempUIDs` map) read and written correctly
- `/cookie_sync` respects GDPR consent — does not return sync URLs for non-consented vendors
- `/setuid` validates that the bidder is known before writing the cookie
- `/setuid` analytics event fired on write
- CORS with `allowCredentials: true` on all sync endpoints — without this, browsers will not send cookies
- TTL/expiration on uid entries: expired UIDs not returned by `/getuids`

### 4. Privacy Enforcement (required, not optional)

- **GDPR / TCF2**: Parse TCF consent string, check vendor consent for each bidder before calling it. A bidder without consent must be omitted from the auction, not called and discarded.
- **CCPA / US Privacy string**: Honor `regs.ext.us_privacy` — block bidders that do not have CCPA opt-out basis
- **GPP (Global Privacy Platform)**: Parse `regs.gpp` and `regs.gpp_sid` — required for US state laws (CPRA, CTDPA, etc.)
- **COPPA**: `regs.coppa = 1` must suppress all user data fields before forwarding to bidders
- **Activity framework**: The Go server's `ActivityControl` gates data passing (user IDs, geolocation, etc.) on privacy rules — the TS port must replicate the same activity gating logic

Critically: publishers failing a GDPR audit will blame the server. Privacy enforcement must be correct, not approximate.

### 5. Stored Requests

- Filesystem backend (for dev/test)
- In-memory cache with configurable size
- Stored request fetch timeout (separate from auction `tmax`)
- If a stored request ID is specified but not found, the request must fail with a clear error (not silently proceed with a partial request)

### 6. Config System

- All Go server config fields must be representable (port, tmax, currency, GDPR, usersync, stored requests, cache, floors, hooks)
- `accountRequired` enforcement: if enabled, requests without a known account ID are rejected
- Bidder-level config: enable/disable individual bidders, per-bidder endpoint overrides
- `blockedApps` list enforcement

### 7. Currency Conversion

- ECB/Prebid currency file fetch on startup and on configurable interval
- Stale rates detection: if the file hasn't refreshed within `staleRatesSeconds`, the converter must refuse cross-currency conversions (not silently use stale rates)
- Inverse rates: if USD→EUR is known, EUR→USD must be derivable without an explicit entry
- Two-hop conversion: if USD→EUR and GBP→USD are known, GBP→EUR must work

---

## Differentiators

Features that would make this TypeScript port genuinely better than the Go reference, not just equivalent.

### 1. JS-Native Adapter Development Experience

The Go server requires Go expertise to write adapters. A TypeScript port opens adapter authorship to the much larger JS/TS developer community. To fully realize this advantage:

- The `Bidder` interface must be simple enough to implement in 50-100 lines
- `makeRequests` / `makeBids` must have clear TypeScript types with JSDoc
- A `createBidderFromConfig(yaml)` factory that auto-implements common patterns (simple POST to a single endpoint) would eliminate boilerplate for 80% of adapters
- First-class error messages from `makeBids` that bubble up as `ext.errors` improve adapter debuggability

### 2. Structured Logging vs Go's Scattered Logs

Go's server logs are inconsistent — some paths log JSON, some log plain text, some log nothing. A TypeScript server built with Fastify's built-in pino logger can emit structured JSON logs for every request, every bidder call, every error, and every privacy enforcement decision. This makes observability dramatically better without custom setup.

### 3. TypeScript Strict Mode as a Safety Layer

`exactOptionalPropertyTypes: true` and `noUncheckedIndexedAccess: true` prevent an entire class of bugs that exist in the Go server (nil pointer equivalents, unchecked map lookups). The TS type system catches missing field handling at compile time.

### 4. Faster Test Feedback Loop

The Go test suite takes 2-5 minutes to compile and run. With `tsx` + Jest + `ts-jest`, tests run without a compile step, and individual test files run in seconds. This makes TDD actually viable for adapter development.

### 5. In-Process Module System

Go plugins have significant limitations (Linux-only, shared memory complications). Node.js allows hook modules and analytics backends to be loaded as ordinary npm packages, making the hooks/module system actually usable for custom integrations.

### 6. Native ESM + Top-Level Await

Config loading, GVL vendor list fetching, and currency rate initialization can all be done with `await` at startup using top-level await in ESM, rather than Go's synchronous blocking patterns or init() functions. This makes startup sequencing explicit and readable.

---

## Anti-Features / Common Mistakes

Things other prebid-server ports and custom implementations consistently get wrong.

### 1. Merging Stored Requests After Validation (Critical)

The correct order is: **parse → merge stored request → merge defaults → validate → auction**. A common mistake is validating the raw incoming request before merging stored requests. This causes stored requests that "complete" an otherwise-invalid request fragment to fail validation, breaking AMP and video endpoints which depend heavily on stored requests.

### 2. Dropping `ext.prebid.responsetimemillis`

Most custom implementations forget this field. Prebid.js uses it to render bidder performance in the browser console. Without it, all bidder timings show as 0 or undefined. Publishers' ad ops teams notice immediately.

### 3. Wrong Price Bucket Boundaries

The Go server's price granularity buckets use floor division with exact boundaries. Floating point rounding errors cause a bid of $2.00 to bucket to $1.90 instead of $2.00. The correct implementation is `Math.floor((cpm - rangeMin) / increment) * increment + rangeMin`, then `toFixed(precision)`. Never use `Math.round` for price buckets.

### 4. Bidder Timeout Not Interrupting HTTP Call

A common mistake is wrapping the bidder call in `Promise.race([bidderCall, timeoutPromise])` but not aborting the underlying HTTP request when the timeout fires. This leaves TCP connections open and causes connection pool exhaustion under load. The `AbortController` signal must be passed down into the HTTP client (`got` supports this natively via `signal` option).

### 5. Not Handling `Promise.allSettled` Rejections

Using `Promise.all` instead of `Promise.allSettled` for the bidder fan-out causes one crashed bidder to abort the entire auction. The correct behavior (matching Go) is that a bidder throwing an exception contributes an error to `ext.errors` but does not prevent other bidders' results from being included in the response.

### 6. Cookie SameSite Attribute

The `uids` cookie must be set with `SameSite=None; Secure` in modern browsers to be sent in cross-site iframe contexts (which is how all user sync iframes work). Omitting `SameSite=None` causes the cookie to be silently dropped by Chrome 80+, breaking user sync entirely.

### 7. Case-Sensitive Bidder Names in `ext`

The Go server normalizes bidder names to lowercase in all response fields. Returning `AppNexus` instead of `appnexus` in `ext.errors` or `seatbid[].seat` causes Prebid.js client-side lookups to fail silently — Prebid.js uses lowercase for all its internal bidder maps.

### 8. Omitting `ext.prebid.type` on Bids

Prebid.js requires `bid.ext.prebid.type` to be one of `banner`, `video`, `native`, `audio` on every bid in the response. Without this field, Prebid.js cannot render the creative. This is set by the adapter in `makeBids` via the `TypedBid.bidType` field and must be propagated to the response.

### 9. Not Enforcing tmax at the Exchange Level

Some implementations enforce tmax per-bidder but not globally at the exchange level. If stored request fetching or request validation is slow, the total response time can still exceed tmax. The `AbortController` should govern the entire `holdAuction` call, not just the bidder fan-out phase.

### 10. Returning HTTP 200 for Fatal Request Errors

The Go server returns HTTP 400 for `BadInput` errors (malformed request, unknown bidder, missing required fields) and HTTP 500 for `BadServer` errors. Returning 200 with an error in the body for invalid requests confuses Prebid.js, which checks the HTTP status code first.

### 11. Ignoring `cur` in Bid Response

When a bidder specifies `currency: 'EUR'` in its `BidderResponse`, the exchange must convert bid CPMs to the request's currency (default USD) before comparing bids and computing price buckets. Skipping currency conversion causes incorrect targeting keys and potentially wrong winner selection in multi-currency setups.

### 12. Not Implementing `/bidders/params`

This endpoint returns the JSON schema for each bidder's `imp.ext.{bidder}` params. Prebid.js calls it at initialization to validate bid params on the client side. Without it, Prebid.js emits a console warning and some integrations refuse to proceed.

---

## Adapter Coverage Analysis

### What AppNexus + Rubicon Cover

Implementing these two adapters in particular validates the two dominant adapter patterns in the prebid ecosystem:

**AppNexus covers:**
- Standard OpenRTB2 POST adapter pattern (most common — ~70% of adapters)
- Multi-format support: banner + video + native in a single request
- Bid extensions: `ext.appnexus` with deal tier, buy type, auction type fields
- `modifyingVastXmlAllowed: true` — the adapter modifies video creative VAST XML (requires the vtrack endpoint to work correctly)
- Response parsing with non-standard seat structure (AppNexus wraps in `tags` array, not standard seatbid)
- GVL vendor ID 32 — required for GDPR consent check to work end-to-end

**Rubicon covers:**
- XAPI endpoint pattern (different URL structure than standard OpenRTB2)
- Account/site/zone ID resolution — rubicon requires publisher-specific IDs passed through `ext.prebid.bidder`
- Banner-only adapter (no video/native in the rubicon XAPI path)
- User sync with redirect syncer type (vs AppNexus iframe syncer)
- Price override / floor handling — Rubicon applies its own floor logic
- `rp` extension namespace in bid response parsing

### What These Two Adapters Do NOT Cover

The following adapter patterns are not exercised by appnexus or rubicon and represent gaps for future adapter implementations:

| Pattern | Representative Adapter | Why It Matters |
|---------|----------------------|----------------|
| Native-only adapter | Triplelift Native | Native request/response parsing is entirely different from banner/video |
| Alias adapter | appnexus aliases (e.g., emtv, adtelligent) | `aliasOf` in bidder-info YAML means the adapter is shared but bidder name differs |
| Multi-seat response | ix, pubmatic | Some adapters return multiple seats in one response — exchange must handle correctly |
| Outstream video | sovrn, spotx | `mtype: 4` bids with inline VAST require different creative handling |
| Audio adapter | tremor | The `audio` imp type is rarely tested |
| DOOH adapter | Hivestack | `dooh` capabilities flag in bidder-info is not exercised |
| VAST-only video | beachfront | Returns VAST URL rather than adm, requires different creative handling |

### Adapter Contract Summary

The two chosen adapters are sufficient to validate the `Bidder` interface contract — specifically that `makeRequests` receives the correct filtered request and `makeBids` output is correctly mapped to `PbsOrtbBid` and surfaced in the response. Any third adapter added later will follow the same interface.

The critical invariant to validate: **the fixture test harness** (reusing Go's JSON test files as Jest inputs) is a stronger parity guarantee than adapter choice. The test harness, once working for appnexus and rubicon, immediately applies to any future adapter added.

---

## OpenRTB 2.6 Changes Relevant to This Port

The Go server's auction pipeline is built primarily around OpenRTB 2.5. OpenRTB 2.6 (released 2022, gaining traction 2024–2025) introduces several changes a TypeScript port should handle correctly rather than ignore:

**`imp.rwdd` (Reward Signal)** — Indicates the impression is rewarded video. Already being passed through by AppNexus and a few others. The TS port should preserve this field when forwarding to adapters even if it does not interpret it.

**`imp.ssai` (Server-Side Ad Insertion)** — Required by video adapters for SSAI workflows. Must pass through cleanly.

**`source.schain` normalization** — In 2.6, supply chain is moved from `ext.schain` to `source.schain`. The Go server handles both. The TS port's request types should accept either location and normalize to `source.schain` internally.

**`regs.gpp` and `regs.gpp_sid`** — These are the primary privacy fields in 2.6 for US state laws. The Go server added GPP support in late 2023. Any TS port targeting 2025+ deployments must implement GPP parsing.

**`bid.mtype`** — Media type of winning bid (1=banner, 2=video, 3=audio, 4=native). Introduced in 2.6 as a standardized alternative to adapter-specific `ext` fields. The `ExtBid.prebid.type` field (PBS-specific) and `bid.mtype` (OpenRTB 2.6) should both be populated in responses.

**Confidence note:** The Go server's handling of 2.5 vs 2.6 fields is well-understood from the codebase. The specific 2.6 field names above are HIGH confidence. The production adoption rate of 2.6-specific fields by publishers is MEDIUM confidence (widely discussed but web verification was unavailable for this research session).
