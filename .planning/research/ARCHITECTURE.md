# Architecture Research: prebid-server-ts

**Date:** 2026-06-10
**Source documents:** PROJECT.md, docs/superpowers/specs/2026-06-01-prebid-server-ts-migration-design.md
**Overall confidence:** MEDIUM-HIGH (Fastify 5, Zod 3, Node.js AbortController, concurrency patterns — well-established; no live doc fetch available, findings from training knowledge + spec analysis)

---

## Component Map

```
main.ts
  └── loadConfig()                         [src/config/]
        ├── ConfigurationSchema (Zod)
        └── BidderInfos (YAML → parsed)
  └── createServer(cfg)                    [src/server/]
        └── Fastify instance (raw, not yet listening)
  └── createRouter(cfg, fastify)           [src/router/]
        ├── constructs all leaf dependencies first
        │     ├── MetricsEngine             [src/metrics/]
        │     ├── RateConverter             [src/currency/]
        │     ├── GDPRPermissions           [src/gdpr/]
        │     ├── PrivacyEnforcement        [src/privacy/]
        │     ├── StoredRequestFetcher      [src/stored_requests/]
        │     ├── UsersyncBuilders          [src/usersync/]
        │     ├── HookExecutionPlan         [src/hooks/]
        │     ├── FloorFetcher              [src/floors/]
        │     └── AnalyticsRunner           [src/analytics/]
        ├── constructs exchange             [src/exchange/]
        │     └── AdaptedBidder registry
        └── registers Fastify route handlers [src/endpoints/]
              ├── openrtb2/auction
              ├── openrtb2/amp
              ├── openrtb2/video
              ├── cookie_sync
              ├── setuid / getuids
              ├── info/bidders / info/bidder_detail
              ├── events/vtrack / events/event
              ├── status / version
              └── static/*
  └── server.listen(port)
```

### Boundary rules

| Boundary | Rule |
|----------|------|
| `config` → everything | Config is constructed first, passed down; nothing imports config at module init time |
| `exchange` → `adapters` | Exchange holds the bidder registry; adapters are injected, not imported directly |
| `endpoints` → `exchange` | Endpoints call `exchange.holdAuction()`; they do not touch bidder internals |
| `endpoints` → supporting modules | All supporting modules are constructor-injected via `createEndpoint(deps)` |
| No module → `router` | Router is a wiring-only layer; no leaf module imports it (prevents circular deps) |
| No module → `server` | Server is framework-only; no business logic |

---

## Data Flow

### Auction request path

```
HTTP POST /openrtb2/auction
  │
  ▼
Fastify route handler (endpoints/openrtb2/auction.ts)
  │
  ├── 1. Parse raw body (JSON.parse — Fastify's built-in body parser)
  ├── 2. Validate with Zod OpenRTBRequestSchema
  │        → 400 BadInput on schema failure (granular field errors preserved)
  ├── 3. Merge stored request (stored_requests.fetch → deepMerge)
  ├── 4. Merge server-side default request (config.defaultRequest)
  ├── 5. Create AbortController; set tmax timer:
  │        setTimeout(() => controller.abort(), req.tmax)
  ├── 6. exchange.holdAuction(auctionRequest, debugLog)
  │        │
  │        ├── a. Split by bidder (one AuctionRequest slice per bidder)
  │        ├── b. Apply GDPR permissions per bidder  [gdpr module]
  │        ├── c. Apply price floors per bidder       [floors module]
  │        ├── d. Fan-out: Promise.allSettled(bidders.map(callBidder))
  │        │        each callBidder:
  │        │          ├── adapter.makeRequests(bidRequest)
  │        │          ├── got.post(bidderURL, { signal: controller.signal })
  │        │          ├── adapter.interpretResponse(rawResponse)
  │        │          └── validate + apply bid adjustments
  │        ├── e. Collect settled results (fulfilled = bids, rejected = errors)
  │        ├── f. Run hooks at each stage                [hooks module]
  │        ├── g. Apply targeting + price granularity    [targeting.ts]
  │        ├── h. Optionally cache creatives
  │        └── i. Build AuctionResponse (seatbid array)
  ├── 7. Serialize response
  ├── 8. Fire analytics (async, non-blocking)           [analytics module]
  └── 9. Reply 200 with OpenRTB response body
```

### tmax signal propagation

```
AbortController
  signal ──► got HTTP options ({ signal })
  signal ──► any intermediate async step that accepts signal
  abort() ──► all in-flight got requests reject with AbortError
             ──► Promise.allSettled catches as rejected (not thrown)
             ──► exchange returns with whatever settled before deadline
```

---

## Suggested Build Order

Build order follows strict dependency layering. Each phase must be stable before the next can be tested.

### Phase 1 — Foundation (no external dependencies)

Build: `errortypes`, `util`, `openrtb_ext` types, `config`

Rationale: Everything else imports these. Config must be stable before router or exchange can be wired. Zod schemas in `openrtb_ext` define the canonical data shapes — these must be locked before exchange or endpoints implement against them. No phase can be tested end-to-end without a working config.

Deliverable: `loadConfig()` returns a fully typed `Configuration`; `openrtb_ext` Zod schemas parse Go fixture JSON without error.

### Phase 2 — Supporting modules (leaf dependencies, no cross-module deps)

Build: `currency`, `gdpr`, `privacy`, `usersync`, `stored_requests`, `metrics`, `analytics`, `hooks`, `floors`

Rationale: These modules depend only on `config` and `errortypes`. They are independent of each other and of `exchange`. Build them in parallel (they can be stubbed with no-op implementations first, then fleshed out). Exchange and endpoints cannot be meaningfully tested without at least stub implementations of all of these.

Deliverable: Each module exports a working (or no-op) implementation of its interface. Unit tests pass against Go fixture inputs.

### Phase 3 — Exchange engine

Build: `adapters` (interface only), `exchange`

Rationale: Exchange depends on all supporting modules (injected). The `BidderAdapter` interface must be locked first since `exchange/bidder.ts` calls it. Only after exchange is stable can endpoint tests exercise a real auction pipeline.

Deliverable: `exchange.holdAuction()` passes all Go fixture tests with nocked bidder HTTP calls.

### Phase 4 — Endpoints + Router

Build: `endpoints/*`, `router`, `server`

Rationale: Endpoints are the thinnest layer — they wire Zod validation to exchange. Router is pure wiring. Server is framework setup. These depend on everything above but add no new business logic.

Deliverable: Integration tests hit Fastify in-process; Go fixture request/response pairs produce identical output.

### Phase 5 — Adapter implementations

Build: `adapters/appnexus`, `adapters/rubicon`

Rationale: The adapter interface is validated in Phase 3. Concrete adapters are independent of each other and of endpoints. Can be developed against the exchange fixture harness from Phase 3.

Deliverable: End-to-end auction with real (nocked) appnexus/rubicon HTTP traffic passes Go fixture tests.

### Dependency graph summary

```
Phase 1 (errortypes, util, openrtb_ext, config)
    │
    ▼
Phase 2 (currency, gdpr, privacy, usersync, stored_requests,
         metrics, analytics, hooks, floors)
    │
    ▼
Phase 3 (adapters interface, exchange)
    │
    ▼
Phase 4 (endpoints, router, server)
    │
    ▼
Phase 5 (appnexus adapter, rubicon adapter)
```

---

## Risks & Mitigations

### Risk 1: Promise.allSettled() unbounded concurrency at scale

**Severity:** HIGH — architectural, not easy to patch post-hoc

**What goes wrong:** `Promise.allSettled(bidders.map(callBidder))` launches every bidder call simultaneously. In production, a single OpenRTB request may have 10-30 bidders. At 500 concurrent auction requests, that is up to 15,000 simultaneous outbound HTTP connections. Node.js uses a single thread; the event loop will handle the I/O callbacks efficiently, but `got`'s connection pool (`http.globalAgent.maxSockets`) defaults to `Infinity` in Node.js, meaning you can exhaust OS file descriptors or downstream bidder rate limits silently.

**Go does not have this problem:** Go's goroutine scheduler + HTTP client connection pools give implicit backpressure.

**Mitigation — required:**
- Configure a per-host got agent with bounded `maxSockets` (e.g., 50 per bidder host). This is the first line of defence.
- For per-request concurrency control (e.g., max 10 bidder calls at a time per auction), wrap `Promise.allSettled` with `p-limit` (the `sindresorhus/p-limit` package). For an ad server, this is typically unnecessary because the number of bidders per request is already small and latency is the constraint, not throughput — but document the decision.
- The `p-limit` approach is MEDIUM confidence — it is the standard Node.js idiom for bounded fan-out and is well-established, but the exact per-request vs global throttle decision requires load-testing to tune.

**Recommended pattern:**
```typescript
// In exchange/bidder.ts — per-request, no global limiter needed
const results = await Promise.allSettled(
  bidders.map(bidder => callBidder(bidder, signal))
);
// Use got agent pool per host (configured once in router wiring)
// rather than a p-limit semaphore per request
```

---

### Risk 2: AbortController does not propagate through all async layers

**Severity:** HIGH — tmax is a correctness requirement, not an optimisation

**What goes wrong:** `AbortController.signal` must be threaded explicitly to every async operation that should respect the deadline. The design correctly passes it to `got` HTTP calls. However, there are several places where the signal can be silently dropped:

1. `stored_requests.fetch()` — if this makes an HTTP call (remote backend), it must also accept and forward `signal`.
2. Custom hook execution — hooks run at multiple stages; any hook that makes an I/O call (analytics, floor fetch, etc.) will not be cancelled by the signal unless it is explicitly threaded through.
3. `setTimeout` for the abort: the timer must be cleared on normal completion, otherwise it fires after the response is sent, aborting the next request's in-flight calls if they share a controller. This is a classic Node.js leak pattern.

**Mitigation — required:**
```typescript
// In each endpoint:
const controller = new AbortController();
const tmaxTimer = setTimeout(() => controller.abort(), tmax);
try {
  const response = await exchange.holdAuction(req, debugLog, controller.signal);
  reply.send(response);
} finally {
  clearTimeout(tmaxTimer); // ALWAYS clear — prevents stale abort
}
```
- All functions that do I/O in the request path must accept `signal?: AbortSignal` and forward it to `got` or any other async I/O.
- Hook execution should be treated as best-effort fire-and-forget (like Go's analytics goroutines) rather than as awaited request-critical work — this avoids the hook's I/O leaking past tmax.

**Confidence:** HIGH — this is standard Node.js AbortController behaviour, well-documented.

---

### Risk 3: Zod parse overhead accumulates at request boundaries

**Severity:** MEDIUM — performance, not correctness

**What goes wrong:** Zod schemas compile into recursive validator functions. For complex OpenRTB2 `BidRequest` objects (which can be deeply nested with many optional fields), Zod's `z.parse()` allocates a new validated object via structural recursion. At 1000 req/s, this generates substantial GC pressure. Zod 3 does not reuse output objects.

**Specific concern:** The design proposes using Zod for the full OpenRTB request body. An OpenRTB request can be 50-200 KB of deeply nested JSON. Parsing with `JSON.parse` is native (fast); then re-walking the parsed tree with Zod adds a second full traversal.

**Mitigation:**
- Use `z.safeParse()` (not `z.parse()`) everywhere — it avoids thrown exceptions which are 10-20x more expensive in V8 than returning a result object.
- For the hot path (auction endpoint), consider `schema.parse(body)` only at the outermost layer, then rely on TypeScript types internally — Zod output types and `unknown` input types give you the safety at the boundary without re-validating internally.
- Use `z.object({ ... }).strip()` (the default) rather than `.strict()` on the OpenRTB request schema — the Go server ignores unknown fields and `.strict()` adds a keyset enumeration cost.
- Lazy schema construction: define Zod schemas at module load time (as module-level `const`), never inside handler functions — this is already implied by the design but must be enforced as a code review rule.

**Confidence:** HIGH — Zod 3 performance characteristics are well understood; the `safeParse` vs `parse` cost is documented in the Zod source and community benchmarks.

---

### Risk 4: Fastify plugin encapsulation breaks Router wiring

**Severity:** MEDIUM — architecture correctness

**What goes wrong:** Fastify 5 uses strict plugin encapsulation: decorators, hooks, and context registered inside a `fastify.register(async (scope) => { ... })` block are scoped to that child scope and are NOT visible to sibling or parent scopes. If any endpoint handler is registered inside a scoped plugin block that expects a decorator (e.g., `request.config`) added at the parent level, the decorator will be undefined at runtime — this is a silent failure in non-strict mode or a crash in strict mode.

The planned Router pattern registers all routes directly on the root Fastify instance (not inside child scopes). This is architecturally safe. The risk arises if a developer later tries to add authentication or rate-limiting hooks inside a scoped plugin and assumes they will affect existing routes.

**Mitigation:**
- Register all route handlers at root scope (directly on the Fastify instance passed to `createRouter()`). Do not wrap routes in `fastify.register()` blocks unless isolation is explicitly desired.
- If route grouping is needed (e.g., a `/openrtb2/` prefix group), use `fastify.register(plugin, { prefix: '/openrtb2' })` but ensure the `exchange` dependency is passed in via closure, not via `fastify.decorate()` — closures are not affected by encapsulation scope.
- Prefer constructor-injected dependencies (the design's existing pattern) over `fastify.decorate()` for business objects. `decorate()` is appropriate only for framework-level cross-cutting concerns (request IDs, etc.).

**Additional pitfall — async plugin registration:**
Fastify requires that async plugins either `await fastify.register(...)` in a properly awaited `after()` call, or use `fastify-plugin` (the `fp()` wrapper) to escape encapsulation. If the Router's `createRouter()` function does `fastify.register(async (f) => { ... })` without `await fastify.ready()` before calling `listen()`, routes may not be registered when the server starts accepting connections.

**Mitigation:**
```typescript
// In server/index.ts — always await ready before listen
await fastify.ready(); // ensures all plugins/routes are registered
await fastify.listen({ port: cfg.port, host: cfg.host });
```

**Confidence:** HIGH — this is a documented Fastify behaviour, unchanged between v4 and v5.

---

### Risk 5: Currency rate converter setInterval leaks across test runs

**Severity:** LOW in production, HIGH in test isolation

**What goes wrong:** `currency/index.ts` uses `setInterval` to refresh exchange rates. If integration tests instantiate `createRouter()` without calling `router.shutdown()`, the interval timer keeps running and prevents Jest from exiting cleanly (Jest detects open handles). This causes flaky CI.

**Mitigation:**
- `createRouter()` must return a `shutdown()` method that calls `clearInterval` on the rate converter, disconnects usersync timers, and drains the floors fetcher.
- Integration tests must call `await router.shutdown()` in `afterEach`/`afterAll`.
- Use `--detectOpenHandles` in Jest config to catch this during development.

**Confidence:** HIGH — standard Node.js test isolation issue with interval timers.

---

### Risk 6: ESM + NodeNext module resolution with static YAML files

**Severity:** LOW — developer experience, not runtime correctness

**What goes wrong:** With `"module": "NodeNext"` and native ESM, `import` can only import JS/TS files. Loading `static/bidder-info/*.yaml` must use `fs.readFileSync` or `fs.promises.readFile` — not `import`. The `yaml` package is a runtime parse utility, not an import transformer. This is already correctly implied by the design (`bidder_info.ts` loads YAML at startup via fs), but the constraint must be documented to prevent developers from attempting dynamic `import()` of YAML files.

**Additionally:** `__dirname` is not available in ESM. Use `import.meta.url` with `new URL('../static/...', import.meta.url)` to resolve static asset paths.

**Mitigation:**
```typescript
// Correct ESM path resolution for static assets:
import { fileURLToPath } from 'node:url';
const STATIC_DIR = fileURLToPath(new URL('../../static', import.meta.url));
```

**Confidence:** HIGH — ESM/NodeNext restriction is well-documented in Node.js and TypeScript docs.

---

### Risk 7: got vs undici for outbound bidder HTTP

**Severity:** LOW — correctness risk is zero; performance risk is real at scale

**What goes wrong:** The design uses `got` for all outbound HTTP. `got` is a well-maintained high-level HTTP client, but it adds a non-trivial abstraction layer. Node.js 26 ships `undici` as its built-in HTTP/1.1+HTTP/2 client with a lower-level API and measurably lower overhead (fewer allocations per request, no extra retry/normalisation layer by default).

For an ad server making thousands of short-lived HTTP requests per second to bidder endpoints, the per-request overhead of `got`'s interceptor chain vs raw `undici.request()` becomes measurable under load.

**Mitigation:** This is not a blocker — `got` is correct and the decision is defensible for maintainability. If load testing shows HTTP client overhead in profiles, `undici` is a drop-in replacement for the outbound calls in `exchange/bidder.ts` without affecting the rest of the system. Document this as a known trade-off.

**Confidence:** MEDIUM — based on published benchmarks from Node.js HTTP client comparisons (undici is the Node.js team's own client). Exact performance delta for this use case requires profiling.

---

## Architecture Verdict

The proposed architecture is structurally sound and maps cleanly to the Go reference. The package-mirrored module layout is the right choice for parity verification. The no-global-singletons rule enforced via constructor injection is correct and will make the codebase testable without module-mock gymnastics.

**The three decisions that need the most care in implementation:**

1. AbortController signal threading — must be explicit and complete; partial threading gives false security.
2. Fastify plugin scope — keep all routes at root scope; use closures not decorators for business dependencies.
3. Zod at the boundary, TypeScript types internally — do not re-validate already-parsed objects inside the exchange or supporting modules.

**The one decision that may need revisiting under load:**

- `got` → `undici` for bidder HTTP is the most likely single optimisation if throughput benchmarks fall short. The interface is narrow (`callBidder` in `exchange/bidder.ts`) so the change is contained.
