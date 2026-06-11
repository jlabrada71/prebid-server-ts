# Phase 5: Endpoints, Adapters, and Integration - Pattern Map

**Mapped:** 2026-06-11
**Files analyzed:** 14 new/modified files
**Analogs found:** 12 / 14

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/endpoints/openrtb2/amp.ts` | endpoint handler | request-response | `src/endpoints/openrtb2/auction.ts` | exact |
| `src/endpoints/openrtb2/video.ts` | endpoint handler | request-response | `src/endpoints/openrtb2/auction.ts` | exact |
| `src/endpoints/bidder_params.ts` | endpoint handler | request-response (cache) | `src/endpoints/info/bidders.ts` | exact |
| `src/endpoints/events/vtrack.ts` | endpoint handler | request-response | `src/endpoints/cookie_sync.ts` | role-match |
| `src/endpoints/events/event.ts` | endpoint handler | request-response | `src/endpoints/setuid.ts` | role-match |
| `src/adapters/appnexus/index.ts` | adapter (Bidder impl) | request-response | `src/exchange/bidder.ts` (NullAdaptedBidder) | role-match |
| `src/adapters/rubicon/index.ts` | adapter (Bidder impl) | request-response | `src/exchange/bidder.ts` (NullAdaptedBidder) | role-match |
| `src/main.ts` | bootstrap/wiring | batch | existing `src/main.ts` | exact |
| `src/router/index.ts` | router | request-response | existing `src/router/index.ts` | exact |
| `vitest.config.ts` | config | — | `jest.config.js` | role-match |
| `test/integration/*.test.ts` | test (integration) | request-response | `test/integration/auction.test.ts` | exact |
| `test/unit/adapters/*.test.ts` | test (unit) | request-response | `test/unit/exchange/exchange.test.ts` | role-match |
| `test/mocks/node.ts` | test utility | — | no analog | none |
| `package.json` | config | — | existing `package.json` | exact |

---

## Pattern Assignments

### `src/endpoints/openrtb2/amp.ts` (endpoint handler, request-response)

**Analog:** `src/endpoints/openrtb2/auction.ts`

**Imports pattern** (`src/endpoints/openrtb2/auction.ts` lines 1-8):
```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Exchange, AuctionRequest, BidderEntry } from '../../exchange/exchange.js';
import type { AdaptedBidder } from '../../exchange/bidder.js';
import type { Runner } from '../../analytics/index.js';
import type { MetricsEngine } from '../../metrics/index.js';
import type { OrtbBidRequest } from '../../openrtb_ext/openrtb.js';
import { BadInput } from '../../errortypes/index.js';
```

AMP additionally needs:
```typescript
import type { Fetcher } from '../../stored_requests/index.js';
// All relative imports use .js extensions (NodeNext ESM)
```

**Deps interface pattern** (`src/endpoints/openrtb2/auction.ts` lines 9-15):
```typescript
interface AuctionEndpointDeps {
  exchange: Exchange;
  adapterMap: Map<string, AdaptedBidder>;
  analyticsRunner: Runner;
  metricsEngine: MetricsEngine;
  maxRequestSize: number;
}
```

AMP equivalent:
```typescript
interface AmpEndpointDeps {
  exchange: Exchange;
  adapterMap: Map<string, AdaptedBidder>;
  storedRequests: Fetcher;
  analyticsRunner: Runner;
  metricsEngine: MetricsEngine;
  maxRequestSize: number;
}
```

**Factory + handler pattern** (`src/endpoints/openrtb2/auction.ts` lines 47-99):
```typescript
export function createAuctionEndpoint(deps: AuctionEndpointDeps) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const startTime = new Date();

    // 1. Parse / validate input
    let bidRequest: OrtbBidRequest;
    try {
      const body = req.body;
      if (!body || typeof body !== 'object') {
        throw new BadInput('request body is required');
      }
      bidRequest = body as OrtbBidRequest;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'invalid request body';
      await reply.code(400).send({ message: msg });
      return;
    }

    // 2. Domain validation (400 on failure)
    if (!bidRequest.id) {
      await reply.code(400).send({ message: 'request.id is required' });
      return;
    }

    // 3. Build auction request + call holdAuction
    const auctionReq: AuctionRequest = { bidRequest, bidders, startTime, account: { id: '...' } };
    const auctionResp = await deps.exchange.holdAuction(auctionReq, {
      enabled: bidRequest.test === 1,
      data: { request: '', response: '' },
    });

    // 4. Log analytics
    deps.analyticsRunner.logAuctionObject({
      status: 200,
      errors: auctionResp.errors,
      startTime,
      response: auctionResp.bidResponse,
    });

    // 5. Send response
    await reply
      .header('Content-Type', 'application/json')
      .send(JSON.stringify(auctionResp.bidResponse));
  };
}
```

**AMP-specific response shape** (from RESEARCH.md / Go amp_auction.go):
```typescript
// AMP returns targeting subset, NOT the full bid response
interface AmpResponse {
  targeting: Record<string, string>; // flattened from winning bid ext.prebid.targeting
  ortb2: {
    ext: Record<string, unknown>;    // bidResponse.ext
  };
}
// After holdAuction, extract targeting from seatbid[].bid[].ext.prebid.targeting
// and flatten all keys into a single Record<string,string>.
```

**Query-param handler registration** (`src/router/index.ts` line 49 pattern):
```typescript
// GET handler with typed Querystring generic
app.get<{ Querystring: AmpQuerystring }>(
  '/openrtb2/amp',
  createAmpEndpoint({ ... }),
);
```

---

### `src/endpoints/openrtb2/video.ts` (endpoint handler, request-response)

**Analog:** `src/endpoints/openrtb2/auction.ts`

Identical structure to AMP minus stored-request merge and targeting extraction. Copy the full factory pattern from `auction.ts`. Differences:
- Accepts `POST` (not GET)
- Returns `OrtbBidResponse` directly (same shape as auction.ts response)
- Adds video-specific defaults to `bidRequest` before calling `holdAuction`
- Calls `deps.analyticsRunner.logVideoObject(...)` (see `src/analytics/index.ts` line 18-24)

**Analytics call difference** (`src/analytics/index.ts` lines 18-24):
```typescript
export interface VideoObject {
  status: number;
  errors: Error[];
  startTime: Date;
  response?: unknown;
}
// Use: deps.analyticsRunner.logVideoObject({ status: 200, errors, startTime, response: bidResponse });
```

---

### `src/endpoints/bidder_params.ts` (endpoint handler, request-response / startup cache)

**Analog:** `src/endpoints/info/bidders.ts` (startup-time serialization, single cached body)

**Startup cache pattern** (`src/endpoints/info/bidders.ts` lines 1-13):
```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { BidderInfos } from '../../config/bidder_info.js';

export function createBiddersEndpoint(bidderInfos: BidderInfos) {
  // Compute once at factory call time — not per request
  const enabled = Object.keys(bidderInfos)
    .filter((name) => !bidderInfos[name]?.disabled)
    .sort();
  const body = JSON.stringify(enabled);       // <-- pre-serialize

  return async (_req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await reply.header('Content-Type', 'application/json').send(body);  // send cached string
  };
}
```

**BidderParams adaptation** — replace startup computation with `fs.promises.readdir` over `static/bidder-params/`:
```typescript
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function createBiddersParamsEndpoint(schemaDir: string) {
  const files = await readdir(schemaDir);
  const data: Record<string, unknown> = {};
  for (const f of files.filter((f) => f.endsWith('.json'))) {
    const bidder = f.replace(/\.json$/, '');
    data[bidder] = JSON.parse(await readFile(join(schemaDir, f), 'utf-8'));
  }
  const cached = JSON.stringify(data);

  return async (_req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await reply.header('Content-Type', 'application/json').send(cached);
  };
}
```

Note: function is `async` at factory level (unlike `bidders.ts`) because `readdir` is async. The factory is called with `await` from `createRouter`.

---

### `src/endpoints/events/vtrack.ts` (endpoint handler, request-response)

**Analog:** `src/endpoints/cookie_sync.ts` (POST body parsing, query param access, JSON response)

**POST body + query param pattern** (`src/endpoints/cookie_sync.ts` lines 1-78 — key excerpts):
```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';

interface VtrackQuery {
  a?: string;   // required account ID
}

export function createVtrackEndpoint(deps: VtrackEndpointDeps) {
  return async (
    req: FastifyRequest<{ Querystring: VtrackQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // Validate required query param (mirrors cookie_sync.ts body check pattern):
    const { a: accountId } = req.query;
    if (!accountId) {
      await reply.code(400).send({ message: 'account id (a) is required query parameter' });
      return;
    }
    // Parse body, proxy to cache service or return 501 if not configured
    const response = { responses: [] as Array<{ uuid: string }> };
    await reply.header('Content-Type', 'application/json').send(JSON.stringify(response));
  };
}
```

**Error response format** (`src/endpoints/openrtb2/auction.ts` line 60-62):
```typescript
// All 400s use { message: string } object — not plain string
await reply.code(400).send({ message: msg });
```

---

### `src/endpoints/events/event.ts` (endpoint handler, request-response)

**Analog:** `src/endpoints/setuid.ts` (query param validation, binary pixel response)

**Pixel response pattern** (`src/endpoints/setuid.ts` lines 68-75):
```typescript
// 1x1 GIF pixel — setuid.ts reuses this for f=b vs pixel responses
await reply
  .code(200)
  .type('image/gif')
  .send(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'));
```

Event endpoint returns 1x1 PNG (not GIF). Pattern is identical but with `image/png` content-type and the PNG byte sequence.

**Query param validation pattern** (`src/endpoints/setuid.ts` lines 30-45):
```typescript
export function createSetUIDEndpoint(
  cookieName: string,
  ttlDays: number,
  syncersByBidder: Map<string, Syncer>,
) {
  return async (
    req: FastifyRequest<{ Querystring: SetuidQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { bidder, uid, f } = req.query;

    if (!bidder) {
      await reply.code(400).send('bidder is required');
      return;
    }
    // ... more param checks before logic
  };
}
```

Event endpoint required params: `t` (win|view), `b` (bid ID), `a` (account ID). Return 204 when `?x=0` (analytics disabled) — same 204 pattern as `src/endpoints/status.ts` lines 3-7:
```typescript
if (!statusResponse) {
  await reply.code(204).send();
}
```

---

### `src/adapters/appnexus/index.ts` (Bidder implementation, request-response)

**Analog:** `src/exchange/bidder.ts` NullAdaptedBidder + `src/adapters/index.ts` Bidder interface

**Bidder interface to implement** (`src/adapters/index.ts` lines 40-43):
```typescript
export interface Bidder {
  makeRequests(request: OrtbBidRequest, reqInfo: ExtraRequestInfo): RequestData[];
  makeBids(
    internalRequest: OrtbBidRequest,
    externalRequest: RequestData,
    response: ResponseData,
  ): { response: BidderResponse; errors: Error[] };
}
```

**RequestData / ResponseData types** (`src/adapters/index.ts` lines 1-16):
```typescript
import type { OrtbBidRequest, OrtbBid } from '../openrtb_ext/openrtb.js';

export interface RequestData {
  method: string;
  uri: string;
  body?: string;
  headers?: Record<string, string>;
  impIDs?: string[];
}

export interface ResponseData {
  status: number;
  body: string;
  headers?: Record<string, string>;
}
```

**TypedBid / BidderResponse return types** (`src/adapters/index.ts` lines 21-43):
```typescript
export interface TypedBid {
  bid: OrtbBid;
  bidType: BidType;
  bidMeta?: Record<string, unknown>;
  dealPriority?: number;
  seat?: string;
}

export interface BidderResponse {
  currency: string;
  bids: TypedBid[];
}

export function newBidderResponse(): BidderResponse {
  return { currency: 'USD', bids: [] };
}
```

**AppNexus-specific implementation notes** (from RESEARCH.md):
```typescript
// File: src/adapters/appnexus/index.ts
import type { Bidder, RequestData, ResponseData, BidderResponse } from '../index.js';
import type { OrtbBidRequest } from '../../openrtb_ext/openrtb.js';
import { newBidderResponse } from '../index.js';

const ENDPOINT_URL = 'http://ib.adnxs.com/openrtb2';
const MAX_IMPS_PER_REQUEST = 10;

export class AppnexusBidder implements Bidder {
  makeRequests(request: OrtbBidRequest, _reqInfo: ExtraRequestInfo): RequestData[] {
    // Batch imps in groups of MAX_IMPS_PER_REQUEST
    // Append ?member_id=X to URL if member param present in imp.ext.prebid.bidder.appnexus
    // Return RequestData[] with method:'POST', Content-Type application/json header
  }

  makeBids(
    _internalRequest: OrtbBidRequest,
    _externalRequest: RequestData,
    response: ResponseData,
  ): { response: BidderResponse; errors: Error[] } {
    if (response.status === 204) return { response: newBidderResponse(), errors: [] };
    // parse response.body, map to TypedBid[]
  }
}
```

---

### `src/adapters/rubicon/index.ts` (Bidder implementation, request-response)

**Analog:** Same as appnexus — `src/adapters/index.ts` Bidder interface

Differences from appnexus (from RESEARCH.md / Go rubicon.go):
```typescript
// One RequestData per imp — NOT batched
// HTTP Basic Auth header: Authorization: Basic base64(username:password)
// Headers: Content-Type: application/json;charset=utf-8, Accept: application/json
// Strip request.ext and request.cur before sending (rubiconRequest.Ext = nil, .Cur = nil)
// imp.ext restructured to rubiconImpExt shape

export class RubiconBidder implements Bidder {
  constructor(
    private readonly endpointURL: string,
    private readonly xapiUsername: string,
    private readonly xapiPassword: string,
  ) {}

  makeRequests(request: OrtbBidRequest, _reqInfo: ExtraRequestInfo): RequestData[] {
    // Return request.imp.length RequestData items — one per imp
    return request.imp.map((imp) => {
      const authHeader = 'Basic ' + Buffer.from(`${this.xapiUsername}:${this.xapiPassword}`).toString('base64');
      return {
        method: 'POST',
        uri: this.endpointURL,
        body: JSON.stringify({ ...request, imp: [imp], ext: undefined, cur: undefined }),
        headers: {
          'Content-Type': 'application/json;charset=utf-8',
          'Accept': 'application/json',
          'Authorization': authHeader,
        },
      };
    });
  }
}
```

---

### `src/main.ts` (bootstrap, wiring)

**Analog:** Existing `src/main.ts` — extend in-place.

**Current `buildAdapterMap` pattern** (`src/main.ts` lines 13-19):
```typescript
function buildAdapterMap(bidderInfos: BidderInfos): Map<string, AdaptedBidder> {
  const map = new Map<string, AdaptedBidder>();
  for (const [name, info] of Object.entries(bidderInfos)) {
    if (!info.disabled) map.set(name, new NullAdaptedBidder());
  }
  return map;
}
```

Replace `new NullAdaptedBidder()` with concrete adapter construction for `appnexus` and `rubicon`; keep `NullAdaptedBidder` as fallback for all others:
```typescript
import { AppnexusBidder } from './adapters/appnexus/index.js';
import { RubiconBidder } from './adapters/rubicon/index.js';
import { HttpAdaptedBidder } from './exchange/bidder.js'; // new wrapper class

function buildAdapterMap(bidderInfos: BidderInfos): Map<string, AdaptedBidder> {
  const map = new Map<string, AdaptedBidder>();
  for (const [name, info] of Object.entries(bidderInfos)) {
    if (info.disabled) continue;
    if (name === 'appnexus') {
      map.set(name, new HttpAdaptedBidder(new AppnexusBidder(), info.endpoint));
    } else if (name === 'rubicon') {
      // rubicon needs xapi creds from config or bidder-info
      map.set(name, new HttpAdaptedBidder(new RubiconBidder(info.endpoint, '', ''), info.endpoint));
    } else {
      map.set(name, new NullAdaptedBidder());
    }
  }
  return map;
}
```

**Startup pattern for async endpoint factories** (`src/main.ts` line 41-42):
```typescript
// Existing synchronous pattern:
const app = await createRouter({ cfg, bidderInfos, exchange, adapterMap, analyticsRunner, metricsEngine });

// After adding bidder_params (async factory), pass schemaDir to router deps:
// createRouter now awaits createBiddersParamsEndpoint internally
```

---

### `src/router/index.ts` (router, request-response)

**Analog:** Existing `src/router/index.ts` — extend in-place.

**Route registration pattern** (`src/router/index.ts` lines 46-59):
```typescript
app.get('/status', createStatusEndpoint(cfg.statusResponse));
app.get('/version', createVersionEndpoint());
// POST route:
app.post(
  '/openrtb2/auction',
  createAuctionEndpoint({ exchange, adapterMap, analyticsRunner, metricsEngine, maxRequestSize: cfg.maxRequestSize }),
);
// Parameterized route:
app.get<{ Params: { bidderName: string } }>(
  '/info/bidders/:bidderName',
  createBidderDetailEndpoint(bidderInfos),
);
```

**Plugin registration pattern** (`src/router/index.ts` lines 35-41):
```typescript
await app.register(cors, {
  credentials: true,
  origin: true,
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept'],
});
await app.register(cookie);
// New: register @fastify/static before ready()
```

**RouterDeps interface** (`src/router/index.ts` lines 21-28):
```typescript
interface RouterDeps {
  cfg: Configuration;
  bidderInfos: BidderInfos;
  exchange: Exchange;
  adapterMap: Map<string, AdaptedBidder>;
  analyticsRunner: Runner;
  metricsEngine: MetricsEngine;
}
// Extend with: storedRequests: Fetcher; schemaDir: string;
```

**New imports to add to router:**
```typescript
import staticPlugin from '@fastify/static';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
// ESM __dirname equivalent:
const __dirname = dirname(fileURLToPath(import.meta.url));
```

---

### `vitest.config.ts` (config)

**Analog:** `jest.config.js` — replace entirely.

**jest.config.js current content** (lines 1-20) shows the problem pattern to eliminate:
```javascript
// CURRENT (to be replaced):
export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/test/**/*.test.ts'],
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        module: 'CommonJS',      // <-- workaround, eliminated by Vitest
        moduleResolution: 'Node',
        esModuleInterop: true,
      },
    }],
  },
};
```

**New vitest.config.ts** (from RESEARCH.md Pattern 5 + verified Context7 docs):
```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,          // required: makes describe/it/expect global (matches existing tests)
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Node 26 natively strips TypeScript — no transform needed.
    // Disabling viteModuleRunner uses pure Node.js imports (NodeNext ESM).
    experimental: {
      viteModuleRunner: false,
    },
  },
});
```

**package.json script changes:**
```json
// Replace:
"test": "jest",
"test:unit": "jest test/unit",
"test:integration": "jest test/integration"
// With:
"test": "vitest run",
"test:unit": "vitest run test/unit",
"test:integration": "vitest run test/integration"
```

---

### `test/integration/*.test.ts` (integration tests)

**Analog:** `test/integration/auction.test.ts` — copy full structure.

**Full integration test structure** (`test/integration/auction.test.ts` lines 1-91):
```typescript
import { createRouter } from '../../src/router/index';  // NOTE: no .js — Jest ts-jest convention
// After Vitest migration, imports stay the same (vitest's moduleNameMapper handles .js stripping)
import { loadConfig } from '../../src/config/index';
import { createExchange } from '../../src/exchange/exchange';
import { NullAdaptedBidder } from '../../src/exchange/bidder';
import { NoopMetricsEngine } from '../../src/metrics/index';
import { NoopRunner } from '../../src/analytics/index';
import type { FastifyInstance } from 'fastify';

let app: FastifyInstance;

beforeAll(async () => {
  const cfg = loadConfig({});
  const exchange = createExchange({ metricsEngine: new NoopMetricsEngine(), externalURL: '' });
  app = await createRouter({
    cfg, bidderInfos: {}, exchange,
    adapterMap: new Map([['appnexus', new NullAdaptedBidder()]]),
    analyticsRunner: new NoopRunner(),
    metricsEngine: new NoopMetricsEngine(),
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe('POST /openrtb2/auction', () => {
  it('returns 200 with a bid response for a valid request', async () => {
    const res = await app.inject({    // <-- Fastify inject(), NOT supertest
      method: 'POST',
      url: '/openrtb2/auction',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'test-req-1', imp: [{ id: 'imp-1', banner: { w: 300, h: 250 } }] }),
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as OrtbBidResponse;
    expect(body.id).toBe('test-req-1');
  });

  it('returns 400 when id is missing', async () => {
    const res = await app.inject({ method: 'POST', url: '/openrtb2/auction', ... });
    expect(res.statusCode).toBe(400);
  });
});
```

**GET endpoint test structure** (`test/integration/simple_endpoints.test.ts` lines 41-46):
```typescript
describe('GET /status', () => {
  it('returns 204 when statusResponse is empty', async () => {
    const res = await app.inject({ method: 'GET', url: '/status' });
    expect(res.statusCode).toBe(204);
  });
});
```

**IMPORTANT:** Existing test imports omit `.js` extension (e.g., `'../../src/router/index'` not `'../../src/router/index.js'`). This works under jest's `moduleNameMapper`. Under Vitest, the same pattern works because Vitest resolves `.ts` files by their TypeScript path. Do NOT add `.js` in test imports — keep the existing convention.

---

### `test/unit/adapters/*.test.ts` (unit tests with msw)

**Analog:** `test/unit/exchange/exchange.test.ts` — copy describe/mock structure.

**Mock adapter pattern** (`test/unit/exchange/exchange.test.ts` lines 35-55):
```typescript
const mockBidder: AdaptedBidder = {
  async requestBid(req: BidderRequest, _c: Conversions, _o: BidRequestOptions, _s: AbortSignal) {
    const seatBid: PbsOrtbSeatBid = {
      bids: [{ bid: { id: 'bid-1', impid: 'imp-1', price: 1.5 } as any, bidType: 'banner', ... }],
      currency: 'USD', httpCalls: [], seat: req.bidderName,
    };
    return { seatBids: [seatBid], errors: [] };
  },
};
```

**msw server setup for adapter unit tests** (from RESEARCH.md Pattern 6 — no existing codebase analog):
```typescript
// test/mocks/node.ts — singleton msw server
import { setupServer } from 'msw/node';
export const server = setupServer();

// In test/unit/adapters/appnexus.test.ts:
import { server } from '../../mocks/node';
import { http, HttpResponse } from 'msw';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('makes POST to ib.adnxs.com/openrtb2', async () => {
  server.use(
    http.post('http://ib.adnxs.com/openrtb2', () =>
      HttpResponse.json({ id: 'resp-1', seatbid: [] })
    )
  );
  // invoke adapter, assert RequestData shape
});
```

---

### `test/mocks/node.ts` (test utility — no analog)

No existing analog in codebase. Create from msw documentation pattern (see RESEARCH.md Pattern 6).

---

### `package.json` (config — extend in-place)

**Analog:** Existing `package.json`.

**Current devDependencies to remove** (`package.json` lines in devDependencies):
```json
"@types/jest": "^30.0.0",
"@types/supertest": "^6.0.0",
"jest": "^29.0.0",
"nock": "^13.0.0",
"supertest": "^7.0.0",
"ts-jest": "^29.0.0"
```

**New devDependencies to add:**
```json
"vitest": "^4.1.8",
"@vitest/coverage-v8": "^4.1.8",
"msw": "^2.14.6"
```

**New production dependency to add:**
```json
"@fastify/static": "^9.1.3"
```

---

## Shared Patterns

### Factory Function Export
**Source:** Every file in `src/endpoints/`
**Apply to:** All new endpoint files (`amp.ts`, `video.ts`, `bidder_params.ts`, `vtrack.ts`, `event.ts`)

Every endpoint exports a `create*Endpoint(deps)` function that returns the Fastify handler. Never export the handler directly; always close over deps via factory. The factory signature:
- Synchronous factory → handler is `async`
- `async` factory (reads files at startup) → must be awaited in `createRouter`

### JSON Response with Pre-serialized Body
**Source:** `src/endpoints/info/bidders.ts` lines 5-12 and `src/endpoints/version.ts` lines 15-19
**Apply to:** `bidder_params.ts` (startup cache), any endpoint with static response

```typescript
// Pre-serialize at factory call time, not per-request:
const body = JSON.stringify(data);
return async (_req, reply) => {
  await reply.header('Content-Type', 'application/json').send(body);
};
```

### Error Response Shape
**Source:** `src/endpoints/openrtb2/auction.ts` lines 59-62
**Apply to:** `amp.ts`, `video.ts`, `vtrack.ts`, `event.ts`

All 4xx responses use `{ message: string }` object:
```typescript
await reply.code(400).send({ message: 'descriptive error text' });
return;
```

Never use plain string (e.g., `reply.code(400).send('error text')`) for JSON endpoints. The `setuid.ts` uses plain string for its non-JSON path — do not copy that for JSON endpoints.

### Fastify Generic Querystring Typing
**Source:** `src/endpoints/setuid.ts` lines 25-34
**Apply to:** `amp.ts` (GET), `event.ts` (GET), `vtrack.ts` (POST with query)

```typescript
// Type the query parameters via Fastify generic:
return async (
  req: FastifyRequest<{ Querystring: MyQueryType }>,
  reply: FastifyReply,
): Promise<void> => {
  const { myParam } = req.query;
  // ...
};
```

### ESM Import Extensions
**Source:** Every `src/**/*.ts` file
**Apply to:** All new source files

All relative imports in `src/` use `.js` extension (NodeNext ESM):
```typescript
import { BadInput } from '../../errortypes/index.js';    // correct
import { BadInput } from '../../errortypes/index';        // wrong — will fail at runtime
```

Test files in `test/` currently omit the extension (jest moduleNameMapper strips it). Under Vitest keep the same convention — do NOT add `.js` to test file imports.

### Noop/Test Double Pattern for Dependencies
**Source:** `src/analytics/index.ts` lines 60-68 and `src/metrics/index.ts`
**Apply to:** `HttpAdaptedBidder` and test setup for new endpoints

When wiring new adapters in tests, use existing `NullAdaptedBidder` as the in-test stand-in:
```typescript
// From test/integration/auction.test.ts lines 17-18:
adapterMap: new Map([['appnexus', new NullAdaptedBidder()]]),
```

For msw-based adapter unit tests, construct the real `AppnexusBidder` / `RubiconBidder` directly (not via `HttpAdaptedBidder`), test `makeRequests` and `makeBids` methods directly.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `test/mocks/node.ts` | test utility | — | No msw usage exists in codebase yet; follow RESEARCH.md Pattern 6 exactly |
| `src/exchange/bidder.ts` (HttpAdaptedBidder class) | adapter wrapper | request-response | `NullAdaptedBidder` exists but never makes real HTTP calls; `HttpAdaptedBidder` is a new class that wraps a `Bidder` and calls `got` — follow RESEARCH.md Pattern 4 |

---

## Metadata

**Analog search scope:** `src/endpoints/`, `src/exchange/`, `src/adapters/`, `src/router/`, `test/integration/`, `test/unit/exchange/`, root config files
**Files scanned:** 23 source files + 22 test files + 3 config files
**Pattern extraction date:** 2026-06-11
