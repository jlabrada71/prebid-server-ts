# Phase 5: Endpoints, Adapters, and Integration - Research

**Researched:** 2026-06-10
**Domain:** Fastify endpoint authoring, prebid-server-go reference implementation, Vitest/msw toolchain migration
**Confidence:** HIGH

## Summary

Phase 5 completes the TypeScript prebid server. Eight items remain: four HTTP endpoints (AMP, video,
vtrack, event), two simpler endpoints (bidders/params, static files), two bidder adapters (appnexus,
rubicon), and three cross-cutting items (Vitest migration, msw HTTP-mock migration, ext.errors
verification). The Go reference implementation is present on disk at
`/mnt/data/sources/advertizing-solutions/prebid-server/prebid-server-go/` and serves as the
authoritative oracle for request/response shapes.

The toolchain migration (Jest → Vitest, nock → msw) is the highest-risk item because it touches
every test file. Vitest 4.1.x supports native Node.js 26 TypeScript stripping without Vite and
without NODE_OPTIONS hacks; msw 2.14.x intercepts undici/native-fetch at the network layer, solving
the nock+got incompatibility. The migration should be done as wave 0 before new endpoint tests are
written so that the whole suite runs consistently from the start.

The four remaining endpoints all follow the established handler pattern: a factory function that
closes over deps and returns a Fastify handler. AMP is the most complex (stored-request merge plus
query-param parsing plus targeting-first response shape). Video is nearly identical to AMP internally
but returns the full bid response, not just targeting. Vtrack and event are lightweight utility
endpoints with no exchange dependency. The bidders/params endpoint reads static JSON files at startup,
caches them in memory, and returns the map on every GET. Static file serving is handled by
`@fastify/static` 9.1.x.

**Primary recommendation:** Migrate toolchain first (wave 0), then implement endpoints in order of
complexity: bidders/params → static → event → vtrack → AMP → video. Implement adapters after AMP
is working, since the appnexus adapter is needed for a real AMP smoke test.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ENDP-02 | GET /openrtb2/amp — query-param driven, AMP-specific defaults, stored request merge | Go reference: amp/parse.go + endpoints/openrtb2/amp_auction.go; response shape: `{ targeting, ortb2 }` |
| ENDP-03 | POST /openrtb2/video — pod-based video auction | Go reference: endpoints/openrtb2/video_auction.go; shares endpointDeps machinery with auction |
| ENDP-11 | GET /bidders/params — bidder parameter JSON schemas from static/ | Go reference: router/router.go NewJsonDirectoryServer; read dir at startup, cache in memory |
| ENDP-12 | POST /vtrack — cache-based win tracking | Go reference: endpoints/events/vtrack.go; requires ?a= account param; proxies to prebid cache |
| ENDP-13 | GET /event — win/view event firing | Go reference: endpoints/events/event.go; required params: t, b, a; returns 1x1 PNG tracking pixel |
| ENDP-14 | GET /static/* — static file serving | @fastify/static 9.1.x plugin; root = static/ directory |
| ADPT-01 | appnexus adapter — standard OpenRTB2 POST | Go reference: adapters/appnexus/appnexus.go; POST to ib.adnxs.com/openrtb2; max 10 imps/request |
| ADPT-02 | rubicon adapter — XAPI-style request format | Go reference: adapters/rubicon/rubicon.go; one request per imp; HTTP Basic Auth (XAPI username/password) |
| TOOL-02 | Vitest as test runner (replaces Jest + ts-jest) | Vitest 4.1.x; native TypeScript strip on Node 26; no NODE_OPTIONS workaround |
| TOOL-03 | msw v2 HTTP mocking compatible with got v14 | msw 2.14.x setupServer; intercepts undici/native-fetch; replaces nock |
| EXCH-04 | ext.errors populated from failed allSettled results | exchange.ts already collects errors; NullAdaptedBidder never rejects — need a test with a rejecting adapter |
| TEST-02 | Go JSON fixture tests for exchange pipeline | exchangetest/*.json format documented; fixtures at exchange/exchangetest/; schema: incomingRequest + outgoingRequests + response |
| TEST-03 | Full integration test coverage | Fastify inject pattern already established in test/integration/; expand to cover new endpoints |
</phase_requirements>

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| HTTP request routing | API / Backend (Fastify router) | — | All routes registered in src/router/index.ts; no browser tier |
| AMP query-param parsing | API / Backend (endpoint handler) | — | Server-side only; AMP requests come from AMP cache via GET |
| Stored request merge | API / Backend (stored_requests module) | — | InMemoryFetcher already implemented; endpoint calls fetch |
| Bidder fan-out (adapter calls) | API / Backend (exchange + adapters) | — | got/fetch outbound from server process |
| Static JSON schema serving | API / Backend | CDN / Static | Files read at startup, served from memory |
| Static file serving | API / Backend (@fastify/static) | — | Fastify plugin streams from disk |
| Win/view pixel tracking | API / Backend (event endpoint) | — | Returns 1x1 PNG byte array; no client JS involved |
| Test HTTP mocking | Test infrastructure (msw setupServer) | — | Node.js process-level interception |

---

## Standard Stack

### Core (already installed — no new installs for endpoints)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| fastify | 5.8.5 | HTTP server | [VERIFIED: node_modules/fastify/package.json] |
| @fastify/cors | 10.1.0 | CORS | [VERIFIED: installed] |
| @fastify/cookie | 11.x | Cookie handling | [VERIFIED: installed] |
| got | 14.6.6 | Outbound HTTP for adapter calls | [VERIFIED: installed; ESM-only] |
| zod | 3.25.76 | Boundary validation | [VERIFIED: installed] |

### New Installs Required
| Library | Version | Purpose | Why |
|---------|---------|---------|-----|
| @fastify/static | 9.1.3 | Static file serving (ENDP-14) | [VERIFIED: npm view 2026-06-10]; Fastify 5 compatible |
| vitest | 4.1.8 | Test runner replacing Jest | [VERIFIED: npm view 2026-06-10]; native ESM + Node 26 TS strip |
| @vitest/coverage-v8 | 4.1.8 | Coverage (optional, matches vitest) | [VERIFIED: npm view 2026-06-10] |
| msw | 2.14.6 | HTTP mocking replacing nock | [VERIFIED: npm view 2026-06-10]; intercepts undici/fetch |

### Packages to Remove (devDependencies)
| Package | Reason |
|---------|--------|
| jest | Replaced by vitest |
| ts-jest | Replaced by vitest native TS |
| @types/jest | Replaced by vitest globals |
| nock | Incompatible with got v14 + undici; replaced by msw |
| supertest | Replaced by Fastify `app.inject()` already used in tests |

**Installation:**
```bash
npm install --save @fastify/static
npm install --save-dev vitest @vitest/coverage-v8 msw
npm uninstall --save-dev jest ts-jest @types/jest nock supertest
```

**Version verification:** [VERIFIED: npm view @fastify/static version → 9.1.3, vitest → 4.1.8, msw → 2.14.6 on 2026-06-10]

---

## Architecture Patterns

### System Architecture Diagram

```
GET /openrtb2/amp?tag_id=X
        │
        ▼
  amp endpoint handler
        │
        ├─── parse query params (tag_id, w, h, curl, consent_string, …)
        │         (amp/parse.go pattern)
        │
        ├─── stored_requests.fetchRequests([tag_id])
        │         (InMemoryFetcher or FilesystemFetcher)
        │
        ├─── merge stored JSON over default request
        │         (JSON merge patch)
        │
        ├─── inject AMP defaults (targeting + cache flags)
        │
        ├─── exchange.holdAuction(auctionRequest, debugLog)
        │         (existing exchange pipeline)
        │
        └─── extract targeting keys from seatbid[].bid[].ext.prebid.targeting
                  return { targeting: {...}, ortb2: { ext: bidResponse.ext } }


POST /openrtb2/video  ──► [same pipeline as /openrtb2/auction but with video defaults]
                               returns full OrtbBidResponse (not targeting subset)

GET  /bidders/params  ──► [startup: readdir static/bidder-params/, cache as Map<string,JSON>]
                               return Content-Type:application/json, cached map

GET  /static/*        ──► [@fastify/static plugin, root=static/]

POST /vtrack?a=acctId ──► [parse body { puts: [] }, proxy to prebid cache service]
                               return { responses: [{ uuid }] }

GET  /event?t=win&b=bidId&a=acctId
                      ──► [validate params, analytics.logAmpObject, return 1x1 PNG]

Adapter flow (inside AdaptedBidder.requestBid):
  Bidder.makeRequests(ortbRequest) ──► [ RequestData[] ]
      │
      ▼
  got.post(requestData.uri, { body, headers, signal })
      │
      ▼
  Bidder.makeBids(internalReq, externalReq, responseData) ──► BidderResponse
```

### Recommended Project Structure
```
src/
├── adapters/
│   ├── index.ts          # Bidder interface + RequestData/ResponseData types (EXISTING)
│   ├── appnexus.ts       # appnexus Bidder implementation
│   └── rubicon.ts        # rubicon Bidder implementation
├── endpoints/
│   ├── openrtb2/
│   │   ├── auction.ts    # EXISTING
│   │   ├── amp.ts        # NEW: ENDP-02
│   │   └── video.ts      # NEW: ENDP-03
│   ├── events/
│   │   ├── event.ts      # NEW: ENDP-13
│   │   └── vtrack.ts     # NEW: ENDP-12
│   ├── bidders_params.ts # NEW: ENDP-11
│   └── static.ts         # NEW: ENDP-14 (registers @fastify/static)
├── exchange/
│   └── bidder.ts         # EXISTING AdaptedBidder + NullAdaptedBidder
```

### Pattern 1: Fastify Endpoint Factory (established pattern)
**What:** A factory function closes over deps and returns a Fastify route handler.
**When to use:** Every new endpoint in this phase.
**Example:**
```typescript
// Source: src/endpoints/openrtb2/auction.ts (existing)
export function createAmpEndpoint(deps: AmpEndpointDeps) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    // parse query params, call exchange, shape response
  };
}
// Registered in src/router/index.ts:
app.get('/openrtb2/amp', createAmpEndpoint({ exchange, storedRequests, ... }));
```

### Pattern 2: Startup-time Cache for Static Data (bidders/params)
**What:** Read all JSON files from `static/bidder-params/` once at server startup, cache as a
pre-serialized JSON string in memory, return it on every GET.
**When to use:** ENDP-11; any endpoint whose response data never changes at runtime.
**Example:**
```typescript
// Source: prebid-server-go/router/router.go newJsonDirectoryServer (adapted)
export async function createBiddersParamsEndpoint(schemaDir: string) {
  const files = await fs.readdir(schemaDir);
  const data: Record<string, unknown> = {};
  for (const f of files) {
    const bidder = f.replace(/\.json$/, '');
    data[bidder] = JSON.parse(await fs.readFile(path.join(schemaDir, f), 'utf8'));
  }
  const cached = JSON.stringify(data);
  return async (_req: FastifyRequest, reply: FastifyReply) => {
    await reply.header('Content-Type', 'application/json').send(cached);
  };
}
```

### Pattern 3: @fastify/static for ENDP-14
**What:** Register the plugin once on the Fastify instance; it serves all matching paths.
**When to use:** ENDP-14 only.
**Example:**
```typescript
// Source: [CITED: https://github.com/fastify/fastify-static]
import staticPlugin from '@fastify/static';
import { fileURLToPath } from 'url';
import path from 'path';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
await app.register(staticPlugin, {
  root: path.join(__dirname, '../../static'),
  prefix: '/static/',
});
```

### Pattern 4: AdaptedBidder wrapping a Bidder (adapter architecture)
**What:** A concrete adapter implements the low-level `Bidder` interface
(`makeRequests` / `makeBids`). An `HttpAdaptedBidder` wrapper class implements `AdaptedBidder`
(`requestBid`) by calling `makeRequests`, firing the HTTP calls with `got`, then calling `makeBids`.
**When to use:** Both ADPT-01 and ADPT-02.
**Example:**
```typescript
// Source: adapters/index.ts pattern (existing types) + Go's exchange/adapter_util.go concept
export class HttpAdaptedBidder implements AdaptedBidder {
  constructor(
    private readonly bidder: Bidder,
    private readonly endpointURL: string,
  ) {}

  async requestBid(
    req: BidderRequest,
    _conversions: Conversions,
    _opts: BidRequestOptions,
    signal: AbortSignal,
  ): Promise<{ seatBids: PbsOrtbSeatBid[]; errors: Error[] }> {
    const requests = this.bidder.makeRequests(req.bidRequest, {});
    const results = await Promise.allSettled(
      requests.map((rd) =>
        got.post(rd.uri, {
          body: rd.body,
          headers: rd.headers,
          signal,
          throwHttpErrors: false,
        }).then((res) => this.bidder.makeBids(req.bidRequest, rd, {
          status: res.statusCode,
          body: res.body,
        }))
      )
    );
    // collect seatBids and errors from results
  }
}
```

### Pattern 5: Vitest configuration (replaces jest.config.js)
**What:** A `vitest.config.ts` that uses native Node TypeScript stripping on Node 26; no Vite
transform overhead; globals enabled so existing `describe/it/expect` calls work without import changes.
**When to use:** TOOL-02 migration.
**Example:**
```typescript
// Source: [VERIFIED: Context7 /vitest-dev/vitest docs 2026-06-10]
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Node 26 natively strips TypeScript; no transform needed.
    // Vite module runner disabled: pure Node.js imports.
    experimental: {
      viteModuleRunner: false,
    },
  },
});
```

### Pattern 6: msw setupServer (replaces nock)
**What:** Create an msw server with handlers, call `server.listen()` / `server.close()` in
`beforeAll`/`afterAll`. At the test level, use `server.use(http.post(...))` for per-test overrides.
**When to use:** TOOL-03 migration; any test that needs to intercept outbound got calls.
**Example:**
```typescript
// Source: [VERIFIED: Context7 /websites/mswjs_io docs 2026-06-10]
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.post('http://ib.adnxs.com/openrtb2', () =>
    HttpResponse.json({ id: 'resp-1', seatbid: [] })
  )
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

### Anti-Patterns to Avoid
- **Re-reading static files on every GET:** Cache bidder-params JSON at startup; do not `fs.readFile` in the request path.
- **Re-registering CORS/cookie plugins:** `@fastify/static` must be registered before `app.ready()`, not per-request.
- **Constructing AdaptedBidder inside the endpoint:** Adapters are wired at router construction time and injected via `adapterMap`.
- **Using nock with got v14:** nock patches Node's `http` module; got v14 uses undici which bypasses it. Always use msw v2 for got mocking. [VERIFIED: nock README; msw comparison docs]
- **Overriding tsconfig module in Vitest:** The current ts-jest config overrides `module: CommonJS` as a workaround. Vitest on Node 26 does not need this — do NOT carry that override into vitest.config.ts.
- **Forgetting `.js` extensions in new files:** Project is strict NodeNext ESM. All relative imports need `.js` extensions. [VERIFIED: tsconfig.json moduleResolution: NodeNext]

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Static file serving | Custom stream handler | @fastify/static | Range requests, etags, MIME detection, directory indexing — all handled |
| HTTP Basic Auth header | Manual `btoa()` | `got` option `username`/`password` or `reqData.SetBasicAuth` pattern → construct `Authorization: Basic ...` header | One line; avoids encoding bugs |
| JSON merge patch for stored requests | Custom deep-merge | Native `JSON.parse` + spread or `json-merge-patch` lib | AMP merge is shallow at top level with imp[0] replacement — but be careful about nested fields |
| ESM TypeScript test transform | Custom loader | Vitest 4.1 on Node 26 (native type stripping) | Zero config on Node 26 |

**Key insight:** The hardest part of bidder adapter implementation is not the HTTP call — it is
correctly mapping the Go `ExtImpAppnexus` / `ExtImpRubicon` extension structures into the outgoing
request body. Hand-roll this mapping from the Go source; do not guess field names.

---

## Common Pitfalls

### Pitfall 1: AMP response shape is NOT the full bid response
**What goes wrong:** Implementing the AMP endpoint to return `OrtbBidResponse` directly gives the
wrong JSON shape. AMP clients expect `{ targeting: Record<string,string>, ortb2: { ext: ... } }`.
**Why it happens:** The auction endpoint returns the full response; AMP is different.
**How to avoid:** Return `AmpResponse` — extract `prebid.targeting` keys from all winning bids,
flatten into a single string map. [VERIFIED: amp_auction.go lines 353–401 + type definition lines 47–54]
**Warning signs:** AMP JS SDK silently ignores the response if `targeting` key is absent.

### Pitfall 2: AMP endpoint requires targeting+cache flags to be set before auction
**What goes wrong:** The stored request may not have `ext.prebid.targeting` or
`ext.prebid.cache.bids` set. Without them, no targeting keys are generated.
**Why it happens:** Go injects these defaults in `ensureAmpTargetingSet()` (amp_auction.go line 783).
**How to avoid:** After merging the stored request, inject `ext.prebid.targeting` and
`ext.prebid.cache.bids` if not already present before calling `holdAuction`. [VERIFIED: amp_auction.go]

### Pitfall 3: Vitest globals must be explicitly enabled
**What goes wrong:** After removing jest, `describe`/`it`/`expect` are undefined because Vitest
does not expose them globally by default.
**Why it happens:** Unlike Jest, Vitest requires `globals: true` in config OR explicit imports.
**How to avoid:** Set `globals: true` in `vitest.config.ts`. Existing test files need no changes.
[VERIFIED: Context7 /vitest-dev/vitest migration docs]

### Pitfall 4: msw `onUnhandledRequest` leaks real network calls
**What goes wrong:** A test omits a handler for an adapter URL; got makes a real network call to
`ib.adnxs.com` and the test passes or fails non-deterministically.
**Why it happens:** msw default is `warn`, not `error`.
**How to avoid:** Always call `server.listen({ onUnhandledRequest: 'error' })` in test setup.
[VERIFIED: mswjs.io listen() docs]

### Pitfall 5: Rubicon sends one request per imp (not batched)
**What goes wrong:** Treating rubicon like appnexus and batching all imps into a single request.
**Why it happens:** Rubicon's XAPI requires one OpenRTB request per impression.
**How to avoid:** `makeRequests` must return `request.imp.length` RequestData items.
[VERIFIED: rubicon.go line 236: `numRequests := len(request.Imp)`]

### Pitfall 6: vtrack requires a prebid-cache service dependency
**What goes wrong:** Implementing vtrack to proxy to a real prebid-cache URL fails in test/dev
environments where no cache is running.
**Why it happens:** The Go implementation calls `prebid_cache_client.Client`.
**How to avoid:** Accept a `cacheClient` interface dep; default to a no-op implementation in tests.
The endpoint should return HTTP 501 or 503 if no cache URL is configured, matching Go's behavior.
[VERIFIED: vtrack.go; cache client is a required dep]

### Pitfall 7: event endpoint returns 204 (no content) when analytics is disabled
**What goes wrong:** Returning the tracking pixel unconditionally; Go returns 204 if
`eventRequest.Analytics != analytics.Enabled`.
**Why it happens:** Analytics mode is controlled by `?x=` query param.
**How to avoid:** Check `?x=1` (analytics enabled) before returning the pixel. Always return 204
for `?x=0`. [VERIFIED: event.go lines 89-92]

### Pitfall 8: EXCH-04 — ext.errors is already collected but NullAdaptedBidder hides it
**What goes wrong:** The `allErrors` collection in exchange.ts works correctly (line 91), but no
existing test uses a failing adapter so the path is unexercised.
**How to avoid:** Add a test adapter that rejects its promise; assert that `bidResponse.ext.errors`
contains the error message. This is a test gap, not a code gap.
[VERIFIED: exchange.ts lines 90-92 — rejection path does push to allErrors]

---

## Code Examples

### AMP query parameter parsing (key params)
```typescript
// Source: prebid-server-go/amp/parse.go ParseParams() — adapted to TypeScript
interface AmpParams {
  storedRequestId: string;  // required: ?tag_id=
  account?: string;         // ?account=
  canonicalUrl?: string;    // ?curl=
  consentString?: string;   // ?consent_string= (fallback: ?gdpr_consent=)
  consentType?: number;     // ?consent_type= (0=none,1=TCF1,2=TCF2,3=USPrivacy)
  debug: boolean;           // ?debug=1
  origin?: string;          // ?__amp_source_origin=
  size: { w: number; h: number; ow: number; oh: number; ms: string };
  slot?: string;            // ?slot=
  targeting?: string;       // ?targeting= (JSON merged into imp[0].ext.data)
  timeout?: number;         // ?timeout= (ms)
}

function parseAmpParams(query: URLSearchParams): AmpParams | Error {
  const tagId = query.get('tag_id');
  if (!tagId) return new Error('AMP requests require an AMP tag_id');
  return {
    storedRequestId: tagId,
    account: query.get('account') ?? undefined,
    consentString: query.get('consent_string') ?? query.get('gdpr_consent') ?? undefined,
    // ...
  };
}
```

### AMP response shape
```typescript
// Source: prebid-server-go/endpoints/openrtb2/amp_auction.go AmpResponse type
interface AmpResponse {
  targeting: Record<string, string>; // flattened from all winning bid targeting keys
  ortb2: {
    ext: OrtbBidResponseExt;         // ext.prebid.errors, ext.prebid.responsetimemillis etc.
  };
}
```

### appnexus adapter key constraints
```typescript
// Source: prebid-server-go/adapters/appnexus/appnexus.go
// - endpoint: http://ib.adnxs.com/openrtb2
// - max 10 imps per request (splitRequests batches at maxImpsPerReq=10)
// - imp.ext.prebid.bidder.appnexus.placementId OR (invCode + member) required
// - if member param present, append ?member_id=X to URL
// - POST with Content-Type: application/json
const MAX_IMPS_PER_REQUEST = 10;
```

### rubicon adapter key constraints
```typescript
// Source: prebid-server-go/adapters/rubicon/rubicon.go
// - endpoint: configured via config.Adapter.Endpoint (not hardcoded in adapter)
// - one request per imp (NOT batched)
// - HTTP Basic Auth: Authorization: Basic base64(xapi_username:xapi_password)
// - headers: Content-Type: application/json;charset=utf-8, Accept: application/json, User-Agent: prebid-server/1.0
// - request.ext is stripped (rubiconRequest.Ext = nil)
// - request.cur is stripped (rubiconRequest.Cur = nil)
// - imp.ext becomes rubiconImpExt with rp.zone_id, rp.target, gpid
```

### Go exchange fixture format (TEST-02)
```json
// Source: prebid-server-go/exchange/exchangetest/targeting-with-winners.json
{
  "incomingRequest": {
    "ortbRequest": { "id": "...", "imp": [...], "ext": {...} },
    "usersyncs": {}
  },
  "outgoingRequests": {
    "appnexus": {
      "expectRequest": { "ortbRequest": {...} },
      "mockResponse": {
        "pbsSeatBids": [{ "seat": "appnexus", "currency": "USD", "pbsBids": [...] }]
      }
    }
  },
  "response": {
    "bids": { "id": "...", "seatbid": [...] }
  }
}
```
TypeScript fixture runner: `for (const file of fs.readdirSync('./exchangetest')) { runSpec(JSON.parse(fs.readFileSync(file))) }`

### Vitest config (vitest.config.ts)
```typescript
// Source: [VERIFIED: Context7 /vitest-dev/vitest, 2026-06-10]
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts'],
    experimental: {
      viteModuleRunner: false, // native Node 26 TypeScript stripping
    },
  },
});
```

### msw server setup for adapter tests
```typescript
// Source: [VERIFIED: Context7 /websites/mswjs_io, 2026-06-10]
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

export const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('appnexus adapter calls correct endpoint', async () => {
  server.use(
    http.post('http://ib.adnxs.com/openrtb2', () =>
      HttpResponse.json({ id: 'r1', seatbid: [] })
    )
  );
  // ... invoke adapter
});
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| nock for HTTP mocking | msw v2 (setupServer) | msw v2 release 2023; nock still unmaintained for undici | nock intercepts Node http module; got v14 uses undici, bypasses nock |
| ts-jest (CommonJS override) | Vitest native TS strip | Vitest 4.1, Node 22.18+ | No NODE_OPTIONS hack; no module override in tsconfig |
| jest.config.js with module:CommonJS override | vitest.config.ts with experimental.viteModuleRunner:false | 2024-2025 | Eliminates dual-module confusion |
| supertest for integration tests | Fastify `app.inject()` | Already done in test/ | inject() is in-process, no TCP port; faster and simpler |

**Deprecated/outdated:**
- `nock`: Does not intercept undici (Node 18+ native fetch, got v12+). Documented in nock README. [VERIFIED: nock installed but incompatible]
- `ts-jest` + `module: CommonJS` override: A workaround for Jest's lack of ESM support. Vitest eliminates the need. [VERIFIED: jest.config.js lines 12-18]
- `supertest`: Already superseded by `app.inject()` in existing test files. The package is in devDeps but unused by existing tests. [VERIFIED: test/integration/auction.test.ts uses inject() only]

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Runtime | ✓ | v26.1.0 | — |
| TypeScript 5.x | Build | ✓ | 5.9.3 | — |
| Fastify 5 | HTTP server | ✓ | 5.8.5 | — |
| @fastify/static | ENDP-14 | ✗ | — | Must install (npm install @fastify/static) |
| vitest | TOOL-02 | ✗ | — | Must install (npm install --save-dev vitest) |
| msw | TOOL-03 | ✗ | — | Must install (npm install --save-dev msw) |
| Go fixtures (prebid-server-go) | TEST-02 | ✓ | On disk | — |
| static/bidder-params/ | ENDP-11 | ✓ | 263 files present | — |

**Missing dependencies with no fallback:**
- `@fastify/static` — required for ENDP-14 static file serving; no Fastify-native alternative
- `vitest` — required for TOOL-02; switching framework is the whole point
- `msw` — required for TOOL-03; undici-compatible mocking

**Missing dependencies with fallback:**
- None identified (all missing deps are the deliberate new installs)

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | **Vitest 4.1.8** (after migration from Jest 29) |
| Config file | `vitest.config.ts` (Wave 0 — does not exist yet) |
| Quick run command | `npx vitest run test/unit` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ENDP-02 | GET /openrtb2/amp returns `{ targeting, ortb2 }` | integration | `npx vitest run test/integration/amp.test.ts` | ❌ Wave 0 |
| ENDP-03 | POST /openrtb2/video returns OrtbBidResponse | integration | `npx vitest run test/integration/video.test.ts` | ❌ Wave 0 |
| ENDP-11 | GET /bidders/params returns JSON map of all bidders | integration | `npx vitest run test/integration/simple_endpoints.test.ts` | ✅ expand |
| ENDP-12 | POST /vtrack returns 400 without ?a= param | integration | `npx vitest run test/integration/vtrack.test.ts` | ❌ Wave 0 |
| ENDP-13 | GET /event returns 1x1 PNG or 204 | integration | `npx vitest run test/integration/event.test.ts` | ❌ Wave 0 |
| ENDP-14 | GET /static/index.html returns 200 | integration | `npx vitest run test/integration/simple_endpoints.test.ts` | ✅ expand |
| ADPT-01 | appnexus makeRequests posts to ib.adnxs.com/openrtb2 | unit | `npx vitest run test/unit/adapters/appnexus.test.ts` | ❌ Wave 0 |
| ADPT-02 | rubicon makeRequests sends one request per imp | unit | `npx vitest run test/unit/adapters/rubicon.test.ts` | ❌ Wave 0 |
| TOOL-02 | All existing Jest tests pass under Vitest | unit+integration | `npx vitest run` | ✅ migrate |
| TOOL-03 | HTTP mocking works for got v14 | unit | `npx vitest run test/unit/adapters/` | ❌ Wave 0 |
| EXCH-04 | ext.errors contains message from rejected bidder | unit | `npx vitest run test/unit/exchange/exchange.test.ts` | ✅ expand |
| TEST-02 | Exchange fixture JSON tests pass | unit | `npx vitest run test/unit/exchange/fixture.test.ts` | ❌ Wave 0 |
| TEST-03 | All 16 endpoints return expected status codes | integration | `npx vitest run test/integration/` | ✅ expand |

### Sampling Rate
- **Per task commit:** `npx vitest run test/unit` (unit suite only, < 30s)
- **Per wave merge:** `npx vitest run` (full suite)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `vitest.config.ts` — replaces jest.config.js; required before any test runs
- [ ] `test/unit/adapters/appnexus.test.ts` — covers ADPT-01 + TOOL-03
- [ ] `test/unit/adapters/rubicon.test.ts` — covers ADPT-02 + TOOL-03
- [ ] `test/integration/amp.test.ts` — covers ENDP-02
- [ ] `test/integration/video.test.ts` — covers ENDP-03
- [ ] `test/integration/vtrack.test.ts` — covers ENDP-12
- [ ] `test/integration/event.test.ts` — covers ENDP-13
- [ ] `test/unit/exchange/fixture.test.ts` — covers TEST-02 (Go fixture runner)
- [ ] `test/mocks/node.ts` — msw server singleton shared across adapter tests

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Rubicon adapter uses HTTP Basic Auth outbound only (server→bidder, not user auth) |
| V3 Session Management | no | No new session state introduced |
| V4 Access Control | no | No access-controlled routes added |
| V5 Input Validation | yes | AMP query params validated before stored-request lookup; vtrack body validated; event params validated |
| V6 Cryptography | no | No new crypto; HTTP Basic Auth for rubicon is standard header, not hand-rolled |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| AMP tag_id injection (stored request ID used as DB key) | Tampering | Zod / manual validation that tag_id is non-empty string; InMemoryFetcher is read-only |
| vtrack body too large | DoS | Fastify body size limit (`maxRequestSize` from config, already used in auction endpoint) |
| event endpoint open redirect | Spoofing | Event endpoint does not redirect — returns pixel. No open redirect risk. |
| SSRF via adapter endpoint URL | Tampering | Adapter URLs are config-driven (bidder-info YAML), not user-supplied |

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | vtrack's prebid-cache client can be a no-op / stub for Phase 5 scope | ENDP-12 research | If a real cache integration is required for Phase 5, must add cache client interface and install a PBS cache |
| A2 | The video endpoint for Phase 5 scope returns the full bid response (not a video-specific shape) | ENDP-03 research | Go's video endpoint has additional pod-assembly logic; if that is required, ENDP-03 complexity increases significantly |
| A3 | appnexus and rubicon bidder-info YAML files in static/bidder-info/ have the endpoint/XAPI config fields needed to construct adapters | ADPT-01/02 | If YAML fields differ from what Go uses, adapter construction will need hard-coded fallbacks |

---

## Open Questions (RESOLVED)

1. **ENDP-03 (video) — full pod assembly or simple pass-through?**
   - What we know: Go's video_auction.go has significant pod-assembly logic (merging pod imps, adpod_id generation, category deduplication).
   - What's unclear: Phase 5 success criteria says "returns full OrtbBidResponse" but does not mention pod assembly.
   - RESOLVED: Implement as a thin wrapper (same pipeline as /openrtb2/auction, different request defaults, video-specific content-type) for Phase 5. Pod assembly is deferred to v2 scope.

2. **ENDP-12 (vtrack) — prebid-cache dependency**
   - What we know: Go vtrack proxies to `prebid_cache_client.Client.PutJson()`.
   - What's unclear: Is there a local dev/test cache available, or should vtrack be a stub for Phase 5?
   - RESOLVED: Implement the endpoint shape (validate params, parse body, respond with `{ responses: [] }`) as a stub that returns 501 if no cacheURL is configured. This satisfies TEST-03 integration coverage without requiring a live cache.

3. **TEST-02 fixture scope — which fixtures are runnable?**
   - What we know: 50+ fixture files exist; many reference Go-specific bidder stubs.
   - What's unclear: Which fixtures can be run against the TypeScript exchange without adapter mocks?
   - RESOLVED: Start with fixtures that use only `appnexus` and `audienceNetwork` bidders (e.g., targeting-with-winners.json) and that don't require Go-specific privacy enforcement. Filter by checking `outgoingRequests` keys against `{appnexus, audienceNetwork, rubicon}`.

---

## Sources

### Primary (HIGH confidence)
- `prebid-server-go/amp/parse.go` — AMP query parameter names and types (verified on disk)
- `prebid-server-go/endpoints/openrtb2/amp_auction.go` — AMP endpoint flow, AmpResponse shape, targeting injection
- `prebid-server-go/endpoints/events/event.go` — event endpoint params (t, b, a, x), pixel response
- `prebid-server-go/endpoints/events/vtrack.go` — vtrack endpoint params, cache client dependency
- `prebid-server-go/router/router.go` — newJsonDirectoryServer pattern for /bidders/params
- `prebid-server-go/adapters/appnexus/appnexus.go` — maxImpsPerReq=10, member URL param, POST shape
- `prebid-server-go/adapters/rubicon/rubicon.go` — one request per imp, XAPIUsername/Password Basic Auth
- `prebid-server-go/exchange/exchange_test.go` — exchangeSpec JSON fixture schema
- Context7 `/vitest-dev/vitest` — Vitest 4.1 configuration, Node 26 native TS, Jest migration guide
- Context7 `/websites/mswjs_io` — msw setupServer, listen/resetHandlers/close lifecycle

### Secondary (MEDIUM confidence)
- `npm view vitest version` → 4.1.8 (verified 2026-06-10)
- `npm view msw version` → 2.14.6 (verified 2026-06-10)
- `npm view @fastify/static version` → 9.1.3 (verified 2026-06-10)
- Node.js 26.1.0 confirmed on target machine (command -v node)

### Tertiary (LOW confidence)
- None — all critical claims verified via tool or on-disk source.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions verified via npm registry and node_modules
- Endpoint behavior: HIGH — Go reference implementation read directly from disk
- Vitest/msw migration: HIGH — verified via Context7 current docs
- Pitfalls: HIGH — most derived directly from Go source code
- Adapter shapes: HIGH — Go source read; TypeScript translation is straightforward

**Research date:** 2026-06-10
**Valid until:** 2026-07-10 (stable: Go source is fixed; Vitest/msw are fast-moving but 30-day window is safe)
