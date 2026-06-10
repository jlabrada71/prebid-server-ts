# Pitfalls Research: prebid-server-ts

**Domain:** Go-to-TypeScript port of a high-throughput OpenRTB2 auction server
**Researched:** 2026-06-10
**Overall confidence:** HIGH — draws on well-documented behaviors of Node.js, TypeScript strict mode,
Fastify 5, Zod 3, and the IAB TCF/consent-string ecosystem

---

## Critical Pitfalls (will break production)

---

### CRIT-1: AbortController does not cancel in-flight `got` HTTP requests by default

**What goes wrong:**
The design maps Go's `context.Context` deadline to `AbortController` + `Promise.race()` for tmax
enforcement. `Promise.race()` resolves/rejects the *local promise*, but it does NOT abort the
underlying `got` HTTP request unless the `AbortController.signal` is explicitly passed to the `got`
call option `signal:`. Without this wiring the bidder's outbound HTTP call keeps running after the
auction has already returned a timeout response, consuming sockets and leaking into the next request
window.

**Why it happens:**
`Promise.race()` only determines which promise wins the race in JavaScript; it has no side-effects
on the other branches. The HTTP request itself runs on the libuv event loop independently.

**Consequences:**
- Under load, socket pool exhaustion and latency spikes from stale requests.
- Misleading metrics: timeout counters fire but requests still burn CPU/sockets.
- At high QPS the Node.js event loop backs up with zombie callbacks.

**Prevention:**
Pass `signal: controller.signal` to every `got` call. Abort the controller in the timeout branch of
`Promise.race()`. Verify with a test: assert that the outbound HTTP server receives a socket RST
when tmax fires.

**Warning sign:** Integration tests that mock bidder latency > tmax never terminate cleanly; socket
count grows under soak testing.

**Phase to address:** Exchange engine implementation (`src/exchange/bidder.ts`). Must be correct
before any auction integration test is written.

---

### CRIT-2: `Promise.allSettled()` silently swallows errors — no bidder failure reaches the caller

**What goes wrong:**
`Promise.allSettled()` never rejects; every settled result has `status: 'fulfilled' | 'rejected'`.
If the per-bidder handler does not explicitly inspect `result.status === 'rejected'` and extract
`result.reason`, bidder errors disappear silently. The auction returns an empty seatbid array with
no warning, which looks like a valid "no fill" to the ad server.

**Why it happens:**
This is the intended behavior of `allSettled()` — it was chosen over `Promise.all()` exactly
because one bidder failure should not abort the auction. The trap is forgetting to wire the rejected
branch into `seatResponseExtra` error tracking.

**Consequences:**
- Adapter bugs are invisible in production; no error metrics, no debug output.
- Fixture tests pass (they only assert on response shape) while the error handling path is dead.

**Prevention:**
After `Promise.allSettled()`, iterate results and route `rejected` entries into the `ExtBid.errors`
/ `seatResponseExtra` collection the same way Go's `runAuction` does. Add a dedicated test: a
bidder that throws must produce a non-empty `response.ext.errors.bidderName` array.

**Warning sign:** An adapter that always throws still produces a 200 response with an empty
seatbid; no error key appears under `ext.errors`.

**Phase to address:** `src/exchange/exchange.ts`, alongside the initial fan-out implementation.

---

### CRIT-3: `noUncheckedIndexedAccess` breaks array/map access patterns ported from Go

**What goes wrong:**
TypeScript's `noUncheckedIndexedAccess: true` (enabled in the tsconfig) makes `arr[i]` return
`T | undefined` and `obj[key]` return `V | undefined` for any index signature. Go code routinely
does `bidResponse.SeatBid[0].Bid[0].Price` — a direct port to `bidResponse.seatBid[0].bid[0].price`
will fail to compile, forcing null-checks everywhere.

**Why it happens:**
Go's type system does not have `undefined`; out-of-bounds array access is a runtime panic, not a
type-level concern. The TypeScript flag is deliberately stricter.

**Consequences:**
- Every array access in ported code needs a guard or non-null assertion (`!`).
- Overuse of `!` defeats the purpose of the flag and hides real bugs.
- Underuse causes hundreds of compile errors that block porting progress.

**Prevention:**
Establish a project convention before porting begins: prefer explicit index checks
(`if (arr.length > 0) { const item = arr[0] }`) or helper utilities (`first(arr): T | undefined`).
Reserve `!` only for cases where a preceding guard already guarantees presence. Never use `as T`
to silence the error.

**Warning sign:** `tsc` output contains hundreds of `Object is possibly 'undefined'` errors in
newly ported files.

**Phase to address:** Foundation phase (errortypes, openrtb_ext types). Establish the convention
before exchange engine porting begins.

---

### CRIT-4: `exactOptionalPropertyTypes` rejects `{ field: undefined }` where Go uses zero values

**What goes wrong:**
Go structs have zero values: an unset `int` is `0`, an unset `string` is `""`, an unset pointer is
`nil`. When JSON-marshalling Go uses `omitempty` to suppress zero values. In TypeScript with
`exactOptionalPropertyTypes: true`, there is a hard distinction between a property being absent
(`{}`) and a property being explicitly set to `undefined` (`{ field: undefined }`). Code that
writes `obj.field = undefined` to "clear" a field will fail to compile if `field` is declared as
`field?: T` (not `field?: T | undefined`).

**Why it happens:**
Pre-`exactOptionalPropertyTypes` TypeScript treated `{ field?: T }` and `{ field?: T | undefined }`
identically. The strict flag closes that gap, and porting code that assigns `undefined` explicitly
breaks.

**Consequences:**
- Subtle serialization divergence: `JSON.stringify` on `{ price: undefined }` produces `{}` but
  may be reached via a different code path than in Go, producing different output shapes.
- Compile errors that are confusing to diagnose for developers unfamiliar with the flag.

**Prevention:**
When a field should be absent from the output, `delete obj.field` or use object spread (`const
result = omitUndefined(obj)` helper). Never assign `undefined` to optional properties. Audit Zod
schemas: `z.optional()` fields should use `.optional()` not `.nullable().optional()` unless the Go
type is genuinely a nullable pointer.

**Warning sign:** `Type 'undefined' is not assignable to type 'T'` on optional property assignment.

**Phase to address:** `src/openrtb_ext/` types definition phase. Applies to every schema.

---

### CRIT-5: ESM + Jest + `ts-jest` — `Cannot use import statement in a module` at test time

**What goes wrong:**
The project uses native ESM (`"module": "NodeNext"`) with `.js` extension imports. Jest by default
runs in a CommonJS context. Unless `ts-jest` is configured for ESM and Jest's `extensionsToTreatAsEsm`
is set, the first `import` statement in any test file crashes the test runner with a syntax error.

**Why it happens:**
Node.js ESM and CommonJS are incompatible module systems. `ts-jest` needs explicit ESM mode:
`useESM: true` in the `ts-jest` transform config. Jest also needs `NODE_OPTIONS='--experimental-vm-modules'`
for ESM support (required through at least Jest 29/30).

**Consequences:**
- The entire test suite is broken from day one if this is not configured correctly.
- ESM/CJS interop errors are notoriously cryptic; the error message points to the import line, not
  the configuration gap.

**Prevention:**
Configure `jest.config.ts` before writing the first test:

```ts
export default {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',  // rewrite .js -> strips extension for Jest resolver
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { useESM: true }],
  },
};
```

Add `"test": "NODE_OPTIONS='--experimental-vm-modules' jest"` to `package.json`.

**Warning sign:** First `jest` run exits with `SyntaxError: Cannot use import statement outside a
module` or `ERR_REQUIRE_ESM`.

**Phase to address:** Toolchain bootstrap — must be solved before any test is written.

---

### CRIT-6: `nock` does not intercept `got` requests in ESM without explicit activation

**What goes wrong:**
`nock` intercepts Node.js's built-in `http`/`https` modules. `got` v12+ uses `undici` as its
default fetch backend (not Node's legacy `http`), which `nock` does not intercept. Bidder HTTP
mocks in unit tests silently fall through to real network calls (or fail with ECONNREFUSED).

**Why it happens:**
`got` v12 switched to `undici` by default. `nock` only patches the legacy `http.request` path.

**Consequences:**
- Unit tests that mock outbound bidder calls with `nock` either make real network calls or fail
  non-deterministically.
- Tests pass locally (network available) and fail in CI (network blocked).

**Prevention:**
Option A: Pin `got` to v11 (uses legacy `http`) — simpler but misses got v12 improvements.
Option B: Configure `got` to use Node's legacy HTTP adapter:
  `import { got } from 'got'; const client = got.extend({ http2: false });` and pass a custom
  `agent` using `http.globalAgent` — forces `nock`-interceptable path.
Option C: Replace `nock` with `msw` (Mock Service Worker) which intercepts at the fetch/undici
level and works with modern `got`.
Option D: Use `undici`'s built-in `MockPool` / `setGlobalDispatcher` for test mocking.

Recommendation: Use `msw` v2 (server-side) as the mock layer — it intercepts at the same level
as `undici` and has first-class Node.js ESM support.

**Warning sign:** Nock intercepts are defined but `got` calls reach the network; nock reports
`Nock: No match for request`.

**Phase to address:** Toolchain bootstrap / first bidder unit test.

---

### CRIT-7: Currency rate converter `setInterval` reference prevents process exit

**What goes wrong:**
`setInterval` for periodic currency rate refresh keeps the Node.js event loop alive indefinitely.
If the server is shut down without calling `clearInterval`, the process never exits cleanly. In
integration tests that spin up the full server in-process, this causes Jest to hang after all tests
pass ("Jest did not exit one second after the test run has completed").

**Why it happens:**
Node.js's event loop stays open as long as there are active timers. `setInterval` is an "active"
timer by default.

**Consequences:**
- `jest --forceExit` becomes necessary, masking real leaks.
- Graceful shutdown in production is broken; `SIGTERM` does not drain in-flight requests cleanly.
- Kubernetes pod termination exceeds grace period, causing forced kills mid-auction.

**Prevention:**
Store all `setInterval` / `setTimeout` handles in the `Router` object. Expose a `shutdown()`
method (already in the design) that calls `clearInterval` on all handles before the Fastify server
closes. In tests, always call `router.shutdown()` in `afterAll()`.

Also consider `timer.unref()` on non-critical background timers (currency refresh, GVL refresh) so
they do not prevent process exit even if `clearInterval` is missed.

**Warning sign:** Jest prints "A worker process has failed to exit gracefully" after integration
tests.

**Phase to address:** `src/currency/` and `src/gdpr/` (vendor list refresh) — must implement
cleanup in the same PR as the timer creation.

---

## Common Mistakes (will cause test failures)

---

### COMMON-1: Floating-point currency conversion diverges from Go

**What goes wrong:**
Go's `float64` and JavaScript's `number` (IEEE 754 double) are the same underlying type, but
rounding behavior in intermediate calculations can diverge. The Go reference implementation uses
`math.Round(amount * rate * 10000) / 10000` (4 decimal places) for bid price conversion. A direct
TypeScript port that uses different rounding or a different number of decimal places will fail
fixture tests where expected prices are computed by Go.

**Why it happens:**
Floating-point is deterministic per IEEE 754, but Go and JavaScript may apply different
compiler-level optimizations (Go's runtime uses strict IEEE 754; V8 may use 80-bit extended
precision for intermediate values on x86 unless `-fno-unsafe-math-optimizations` is implied).

**Consequences:**
- Fixture tests fail by tiny amounts (`1.2300000000000002` vs `1.23`) depending on the currency
  pair and amount.
- Bid prices differ between Go and TypeScript servers, breaking A/B comparisons.

**Prevention:**
Mirror Go's rounding exactly: multiply, round to 4 decimal places using `Math.round(x * 10000) /
10000`, then divide. Do not use `toFixed()` for intermediate values (it converts to string).
Write a specific fixture test for each currency pair used in integration tests.

**Warning sign:** Currency unit tests pass but auction integration tests show `expected 1.23 but
received 1.2300000000000002`.

**Phase to address:** `src/currency/` — write the rounding function before it is called from
exchange.

---

### COMMON-2: Zod `.parse()` throws; `.safeParse()` needed at HTTP boundary

**What goes wrong:**
Zod's `.parse()` throws a `ZodError` on validation failure. If called directly in a Fastify route
handler without a try/catch, Fastify's default error handler returns a generic 500. The Go server
returns a 400 with a structured error body listing all validation failures. Fixture tests that
exercise bad-input paths will fail because the status code is 500 instead of 400.

**Why it happens:**
Developers porting Go's explicit error returns (`if err != nil { return nil, err }`) sometimes
forget that Zod's parse throws rather than returning an error value.

**Consequences:**
- All bad-input fixture tests fail with wrong HTTP status code.
- Error response shape diverges from Go's `["invalid request: field X is required"]` format.

**Prevention:**
Always use `schema.safeParse(body)` at the HTTP boundary. Check `result.success`; if false, map
`result.error.errors` to the Go-compatible error string format and return HTTP 400.

```ts
const result = OpenRTBRequestSchema.safeParse(body);
if (!result.success) {
  return reply.status(400).send(formatZodErrors(result.error));
}
```

**Warning sign:** Bad-input fixture tests return 500 instead of 400.

**Phase to address:** All endpoint handlers — establish `safeParse` + error-mapping pattern in the
first endpoint implemented, then replicate.

---

### COMMON-3: Zod schema performance degrades with `z.union()` on large discriminated types

**What goes wrong:**
Zod evaluates `z.union([A, B, C, ...])` by attempting each branch in order and collecting errors
from all branches before choosing the best match. For OpenRTB request objects that contain
discriminated unions (e.g., native ad objects, video placement types), each failed branch
contributes to a growing error collection. At high QPS (thousands of auction requests/second),
this overhead compounds.

**Why it happens:**
`z.union()` is an exhaustive-search union. `z.discriminatedUnion()` is an O(1) lookup by
discriminant key, but requires a literal discriminant field — not all OpenRTB union types have
one.

**Consequences:**
- Increased per-request latency (5-30ms added per complex union validation under load, based on
  community benchmarks with large schemas).
- CPU profiler shows Zod internals dominating at high QPS.

**Prevention:**
- Use `z.discriminatedUnion('field', [...])` wherever a literal discriminant exists.
- For OpenRTB types without a discriminant, use `z.object()` with optional fields rather than
  union, matching Go's struct-with-omitempty approach.
- Consider a `z.preprocess()` step to strip unknown fields before validation to reduce the work
  Zod does.
- Benchmark validation in isolation at 500 req/s before the exchange engine is integrated.

**Warning sign:** `perf_hooks` or a flame graph shows `ZodUnion._parse` consuming >10% of request
CPU at modest QPS.

**Phase to address:** `src/openrtb_ext/` schema definition. Optimize during schema authoring, not
after.

---

### COMMON-4: TCF consent string parsing — vendor list version mismatch

**What goes wrong:**
`@iabtechlab/consent-string` parses TCF v1 and v2 consent strings. The parsed object's
`isServiceSpecific`, `useNonStandardStacks`, and vendor-allowed lookups depend on the GVL (Global
Vendor List) version encoded in the consent string matching the locally loaded GVL. If the GVL
file is stale (loaded at startup, never refreshed) while live consent strings reference a newer
GVL version, `isVendorAllowed(vendorId)` may return `false` for legitimately consented vendors.

**Why it happens:**
The TCF spec requires that the GVL version in the consent string match the version the CMP used
when collecting consent. If the server's cached GVL is behind the live GVL, vendors added in
newer GVL versions are always seen as "not consented" even when consent was granted.

**Consequences:**
- GDPR enforcement blocks bidders that are legitimately allowed, reducing fill rate.
- The failure is silent — no error is thrown; `isVendorAllowed` just returns false.

**Prevention:**
- Implement the GVL refresh ticker (already in the design) and validate that a refresh actually
  updates the in-memory GVL used for subsequent consent lookups.
- Log a warning when a consent string's declared GVL version differs from the locally cached
  version by more than N versions.
- Mirror Go's behavior: when GVL version mismatch is detected, fall back to "allow" rather than
  "deny" (fail-open) to avoid incorrectly blocking consented vendors.

**Warning sign:** GDPR unit tests pass but integration tests with real consent strings produce
fewer bids than expected.

**Phase to address:** `src/gdpr/` implementation. Add GVL-version-mismatch test as a required
fixture.

---

### COMMON-5: Cookie sync CORS — `credentials: true` + wildcard origin is rejected by browsers

**What goes wrong:**
The design specifies `@fastify/cors` with `allowCredentials: true` and all origins permitted.
The W3C CORS spec explicitly forbids pairing `Access-Control-Allow-Credentials: true` with
`Access-Control-Allow-Origin: *`. Browsers reject this combination with a CORS error; the cookie
sync iframe/redirect call fails silently.

**Why it happens:**
Wildcard origin (`*`) is not a "credentialed" origin under the CORS spec. Go's server handles
this by echoing back the request's `Origin` header as the allowed origin (dynamic reflection),
not by returning `*`.

**Consequences:**
- Cookie sync calls from publisher pages fail in all browsers.
- Synced user IDs are never written; cookie matching breaks entirely.

**Prevention:**
Configure `@fastify/cors` with `origin: (origin, cb) => cb(null, origin ?? false)` (reflect
request origin) and `credentials: true`. This mirrors what `prebid-server-go` does. Add an
integration test that asserts the response `Access-Control-Allow-Origin` header equals the
request `Origin` header (not `*`) when `credentials` is needed.

**Warning sign:** Browser console shows `Access-Control-Allow-Origin cannot be wildcard when
credentials mode is include`.

**Phase to address:** Router / CORS configuration — must be correct before any usersync endpoint
is tested in a browser.

---

### COMMON-6: Usersync redirect URL template escaping diverges from Go

**What goes wrong:**
Go's usersync URL template uses `%s` placeholders replaced via `fmt.Sprintf`. The TypeScript
implementation uses template literals or string replacement. When the redirect URL itself contains
`&` characters (e.g., `https://sync.bidder.com/?gdpr={{.GDPR}}&gdpr_consent={{.GDPRConsent}}`),
incorrect escaping produces double-encoded or unencoded parameters that SSPs reject.

**Why it happens:**
Go and JavaScript have different URL encoding behaviors. Go's `url.QueryEscape` encodes space as
`+`; JavaScript's `encodeURIComponent` encodes space as `%20`. The IAB usersync spec expects
specific encoding.

**Consequences:**
- Redirect chains break for bidders that validate the consent string encoding.
- Unit tests using hardcoded expected URLs pass with the wrong encoding.

**Prevention:**
Reuse Go's fixture files for usersync URL generation tests. The expected output strings encode
the contract. Write a parametric test over all bidder YAML configs that builds URLs and compares
against Go-generated expected values.

**Warning sign:** Usersync fixture tests fail with URL encoding differences (`%20` vs `+` or
double-encoded `%26`).

**Phase to address:** `src/usersync/` implementation.

---

### COMMON-7: `setuid` cookie writes with `SameSite=None` require `Secure` flag

**What goes wrong:**
Modern browsers (Chrome 80+) require that cookies with `SameSite=None` also carry the `Secure`
attribute. The `setuid` endpoint writes third-party cookies. If the `Secure` flag is omitted, the
cookie is silently rejected by the browser when the server runs on HTTP (development) and is also
rejected by some browsers even on HTTPS.

**Why it happens:**
The Go server sets `Secure: true` conditionally based on config (`usersync.cookie.secure`). A
direct TypeScript port may miss this config lookup, always omitting `Secure`.

**Consequences:**
- Third-party cookie writes fail silently in all modern browsers.
- Integration tests running over HTTP pass; browser-based QA fails.

**Prevention:**
Pass the `Secure` flag from config through to the `fastify.setCookie()` call. Add an integration
test that asserts the `Set-Cookie` header contains `SameSite=None; Secure` when the config option
is enabled.

**Warning sign:** `Set-Cookie` header present in response but browser DevTools shows the cookie
not being stored.

**Phase to address:** `src/endpoints/setuid.ts`.

---

## ESM/TypeScript Toolchain Pitfalls

---

### ESM-1: `.js` extension imports break `ts-jest` module resolution without `moduleNameMapper`

**What goes wrong:**
Native ESM TypeScript requires imports like `import { foo } from './utils/index.js'` — the `.js`
extension is mandatory at runtime (Node resolves the `.ts` → compiled `.js`). However, `ts-jest`
resolves modules at compile time against `.ts` files and fails to find `./utils/index.js` because
the file on disk is `./utils/index.ts`.

**Why it happens:**
This is a fundamental impedance mismatch between TypeScript's ESM output convention and Jest's
module resolver. `ts-jest` does not automatically strip `.js` from imports when looking for `.ts`
source files.

**Solution:**
Add a `moduleNameMapper` entry in `jest.config.ts`:
```ts
moduleNameMapper: {
  '^(\\.{1,2}/.*)\\.js$': '$1',
}
```
This rewrites `./foo.js` → `./foo` so Jest's resolver finds `foo.ts`.

**Warning sign:** `Cannot find module './utils/index.js'` in Jest output even though the file
exists as `.ts`.

---

### ESM-2: Dynamic `import()` of JSON files requires `--experimental-json-modules` or `with { type: 'json' }`

**What goes wrong:**
Loading bidder-params JSON schemas via `import('./static/bidder-params/appnexus.json')` requires
either the `--experimental-json-modules` flag (older Node) or import assertions
(`import data from './file.json' with { type: 'json' }`) in Node 22+. Plain dynamic import of
JSON fails with `ERR_UNKNOWN_FILE_EXTENSION`.

**Why it happens:**
ESM treats file extensions as content-type hints. `.json` is not handled natively without explicit
opt-in.

**Solution:**
Use `fs.readFileSync` + `JSON.parse` for JSON loading (synchronous at startup is fine) or use the
`with { type: 'json' }` assertion syntax. Avoid dynamic `import()` for JSON files.

---

### ESM-3: `tsx` in development silently ignores `moduleResolution: NodeNext` edge cases

**What goes wrong:**
`tsx` (used for `npm run dev`) transpiles TypeScript without running the TypeScript compiler.
It resolves modules differently from `tsc` — in particular, it handles some import patterns that
`tsc --noEmit` would reject. Code that works with `tsx` may fail during `npm run build` or in
production (`node dist/main.js`).

**Why it happens:**
`tsx` is a DX tool, not a type checker. It uses esbuild under the hood with its own resolution
logic.

**Prevention:**
Run `tsc --noEmit` as part of the CI pipeline (not just in `build`) to catch type errors and
resolution failures that `tsx` hides. Never use `tsx` as a correctness signal.

---

### ESM-4: Circular imports cause `undefined` values at module initialization time

**What goes wrong:**
ESM has defined (but subtle) circular import semantics: if module A imports B and B imports A,
and A's export bindings are read by B before A has finished evaluating, they are `undefined`.
This is different from CommonJS where `require()` returns the partially-evaluated cache. The
package-mirrored structure (many modules importing from `openrtb_ext/`) is at moderate risk for
circular dependency chains during refactoring.

**Why it happens:**
When adding a dependency in both directions between two modules (e.g., `exchange` imports
`errortypes` and `errortypes` imports a type from `exchange`), the initialization order may leave
one module's bindings as `undefined` at the call site.

**Prevention:**
Use a dependency graph tool (`madge` or `dependency-cruiser`) as part of CI to detect and fail
on circular imports. Keep `errortypes/` and `openrtb_ext/` as leaf nodes (no imports from upper
layers).

---

### ESM-5: `@types/node` version must match the Node.js runtime version

**What goes wrong:**
Node.js 26 LTS ships with `crypto.randomUUID()`, `fetch` (undici-based), and other APIs that may
not be typed in older `@types/node` versions. Using `@types/node@18` with Node.js 26 produces
spurious "Property does not exist" TypeScript errors for built-in APIs.

**Solution:**
Pin `@types/node` to `^26.0.0` (or `latest` within the major). Document this constraint in
`package.json` comments.

---

## Go→TypeScript Translation Traps

---

### TRAP-1: Go's `omitempty` ≠ TypeScript's optional field — serialization diverges

**What goes wrong:**
Go's `json:",omitempty"` suppresses zero values (`0`, `""`, `false`, `nil`, empty slice) from
JSON output. TypeScript's `JSON.stringify` includes `0`, `""`, and `false` but omits `undefined`.
The mapping is not 1:1:

| Go value | `omitempty` outputs | TypeScript `undefined` | TypeScript `0`/`""`/`false` |
|----------|--------------------|-----------------------|-----------------------------|
| `0` | omitted | omitted (undefined) | included |
| `""` | omitted | omitted (undefined) | included |
| `false` | omitted | omitted (undefined) | included |
| `nil` ptr | omitted | omitted (undefined) | N/A |

A ported struct that serializes `price: 0` will include `"price": 0` in JSON output while Go omits
it. Fixture tests that assert on exact JSON output will fail.

**Prevention:**
When a field uses `omitempty` in the Go source, make the TypeScript equivalent `field?: T`
(optional) and only set it when the value is non-zero. For the rare case of "zero is meaningful"
(e.g., `bid.price = 0` is a valid no-bid signal), do NOT use `omitempty` in Go either — check the
Go source carefully.

---

### TRAP-2: Go interface nil vs TypeScript `null`/`undefined` — different truthiness

**What goes wrong:**
Go has two nil concepts: a nil pointer (unset reference) and a nil interface value (an interface
holding neither type nor value). An interface value that holds a non-nil type but a nil pointer is
NOT nil: `var e error = (*MyError)(nil)` is a non-nil error. TypeScript has `null` and `undefined`,
both of which are falsy. Porting Go nil-interface checks as `if (obj == null)` misses the
"typed nil" case.

**Why it matters here:**
The `errortypes` package defines typed errors. If Go code checks `if err != nil` on a typed error
pointer, a TypeScript port using `if (err != null)` is correct only if the TypeScript type is a
class instance (not an interface). Ensure error constructors always return fully initialized
objects; never set an error variable to `null` when the intent is "no error" — use `undefined`
consistently.

**Prevention:**
Use `undefined` (not `null`) for "absent" throughout the codebase. Add ESLint rule
`@typescript-eslint/no-explicit-null` or use `strictNullChecks` (already enabled via `strict:
true`) to catch mixing.

---

### TRAP-3: Go's `sync.Map` concurrent writes → TypeScript's single-threaded map writes need no lock but DO need care with async

**What goes wrong:**
Go uses `sync.Map` or `sync.Mutex`-guarded maps for shared state accessed from goroutines. In
TypeScript/Node.js, the event loop is single-threaded, so plain `Map` is safe for synchronous
accesses. However, if two `async` functions both `await` something and then write to the same
`Map`, interleaving is possible — one write happens after the first `await`, and the other write
also happens after its `await`, but between those two writes a third function may have read the
map.

**Why it matters here:**
The exchange fan-out collects bid results into a shared data structure. If the collection step
uses `await` inside a loop rather than `Promise.allSettled()`, race-like interleaving can occur:

```ts
// BAD: apparent race, results collected piecemeal
for (const bidder of bidders) {
  const result = await fetchBid(bidder);  // event loop released here
  results.set(bidder, result);             // another callback may run here
}
```

`Promise.allSettled()` avoids this by collecting all results atomically after all promises settle.

**Prevention:**
Never mix `await`-in-loop with shared mutable state. Always use `Promise.allSettled()` (or
`Promise.all()`) for fan-out patterns. This is already in the design — just ensure it is not
accidentally replaced with a `for...await` loop during implementation.

---

### TRAP-4: Go's `context.Value()` keying → TypeScript has no equivalent; use explicit parameter passing

**What goes wrong:**
Go passes request-scoped data (request ID, debug flag, privacy settings) via `context.Value(key)`.
TypeScript has no direct equivalent. A common mistake is to introduce a global or module-level
variable to carry this data between functions, which breaks under concurrent requests (even in
single-threaded Node.js, since two requests can be in flight simultaneously with interleaved
async steps).

**Prevention:**
The design's `Router`/dependency-injection approach is correct. Pass request-scoped data as
explicit function parameters or as properties of a per-request context object. Never use
module-level state for per-request data. `AsyncLocalStorage` is the Node.js equivalent of Go
context for async propagation, but it adds complexity — prefer explicit parameters for the core
auction path.

---

### TRAP-5: Go's multi-return `(T, error)` maps to TypeScript discriminated union or Result type — not thrown errors

**What goes wrong:**
Go functions return `(value, error)`. Porting this as thrown errors changes the calling convention:
callers must use `try/catch` instead of `if err != nil`. Under `noUncheckedIndexedAccess` and
`exactOptionalPropertyTypes`, a thrown-error style is harder to statically reason about.

In the auction pipeline, Go code like:
```go
imp, errs := getImpressions(req)
// continue with imp even if errs is non-empty
```
returns partial results alongside non-fatal errors. Throwing an error discards partial results.

**Prevention:**
For functions that return partial results + non-fatal errors (the auction pipeline), use a
`Result` pattern:
```ts
type AuctionResult<T> = { value: T; warnings: BidderError[] };
```
Reserve `throw` for truly fatal errors (bad config, programming errors). Use Zod's `safeParse`
style (return `{ success, data, error }`) for validation functions. This directly mirrors Go's
idiomatic error handling and preserves the ability to return partial results.

---

### TRAP-6: Go `time.Duration` nanoseconds vs JavaScript milliseconds for `tmax`

**What goes wrong:**
Go's `BidRequest.TMax` is in milliseconds (per the OpenRTB spec). Go's `time.Duration` is in
nanoseconds. The Go server converts: `time.Duration(req.TMax) * time.Millisecond`. A TypeScript
port that does not check the unit and passes `tmax` directly to `setTimeout(fn, req.tmax)` is
correct (JS `setTimeout` takes milliseconds). However, if internal deadline arithmetic uses
Go-style duration calculation (multiplying by 1,000,000), the timeout fires 1,000,000x too late.

**Prevention:**
Document the unit at the source. Add a comment: `// tmax is in milliseconds per OpenRTB spec`.
Write a unit test asserting that a bid with `tmax: 100` times out within 200ms wall time.

---

### TRAP-7: YAML bidder-info parsing — Go's struct tags do camelCase mapping; TypeScript `yaml` library does not

**What goes wrong:**
Go's `yaml.v2` maps YAML keys to Go struct fields by lowercasing the field name. The bidder YAML
files use snake_case keys (`endpoint_compression`, `openrtb`, `sync_type`). The TypeScript `yaml`
package parses keys as-is (snake_case). If the TypeScript `BidderInfo` type uses camelCase fields
(as is TypeScript convention), there is a mismatch: `yaml.parse()` returns `{ sync_type: ... }`
but the TypeScript type expects `{ syncType: ... }`.

**Prevention:**
Either: (A) declare `BidderInfo` with snake_case field names matching the YAML files exactly, or
(B) write a transformation step that converts snake_case keys to camelCase after parsing. Option A
is simpler and avoids a transformation bug surface. Match whatever shape Go produces in its parsed
structs. Add a snapshot test that parses the appnexus YAML and asserts on all field names.

**Warning sign:** `bidderInfo.syncType` is `undefined` while `bidderInfo.sync_type` has the value.

---

## Phase-Specific Warnings

| Phase | Topic | Likely Pitfall | Mitigation |
|-------|-------|---------------|------------|
| Toolchain bootstrap | Jest + ESM | ESM-1, CRIT-5 | Configure `moduleNameMapper` + `NODE_OPTIONS` before first test |
| Toolchain bootstrap | `nock` + `got` | CRIT-6 | Evaluate `msw` or `undici.MockPool` before writing bidder mocks |
| `openrtb_ext/` types | Strict TypeScript flags | CRIT-3, CRIT-4 | Establish array/optional conventions before porting |
| `openrtb_ext/` types | YAML parsing | TRAP-7 | Use snake_case field names in `BidderInfo` type |
| `openrtb_ext/` types | Zod union performance | COMMON-3 | Prefer `discriminatedUnion`; benchmark early |
| `openrtb_ext/` types | Serialization parity | TRAP-1 | Map all `omitempty` fields to optional TypeScript fields |
| `currency/` | Rounding | COMMON-1 | Mirror Go's 4-decimal `Math.round` exactly |
| `currency/` | Timer leak | CRIT-7 | `clearInterval` in `shutdown()`; `timer.unref()` on background ticks |
| `gdpr/` | GVL version mismatch | COMMON-4 | Log version delta; fail-open on mismatch |
| `gdpr/` | Timer leak | CRIT-7 | Same as currency — refresh ticker must be cleared on shutdown |
| `exchange/` | `allSettled` error swallowing | CRIT-2 | Map `rejected` results to `ext.errors` in same PR as fan-out |
| `exchange/` | `got` abort | CRIT-1 | Pass `signal` to every `got` call; test with delayed mock |
| `exchange/` | tmax units | TRAP-6 | Document unit; add timing assertion test |
| `exchange/` | Async shared state | TRAP-3 | Audit for `await`-in-loop + shared mutation |
| `endpoints/` | Zod `.parse()` vs `.safeParse()` | COMMON-2 | Pattern-establish in first endpoint handler |
| `endpoints/` | Multi-return errors | TRAP-5 | Use `Result<T>` pattern for partial-result functions |
| `usersync/` | URL encoding | COMMON-6 | Use Go fixture files as expected-URL test oracles |
| `usersync/` | Cookie `Secure` flag | COMMON-7 | Wire config option through to `setCookie` |
| `router/` | CORS credentials | COMMON-5 | Reflect `Origin` header; never use `*` with `credentials` |
| All modules | `context.Value` pattern | TRAP-4 | Explicit parameter passing; no module-level per-request state |
| All modules | `omitempty` serialization | TRAP-1 | Audit every ported struct for `omitempty` fields |

---

## Sources

- IAB TCF spec v2.2 and `@iabtechlab/consent-string` README (consent string parsing semantics)
- Fastify 5 migration guide (breaking changes from v4 — see fastify.dev)
- Zod v3 documentation — `discriminatedUnion` vs `union` performance characteristics
- Node.js ESM documentation — `with { type: 'json' }` import assertions (Node 22+)
- Jest ESM support documentation — `extensionsToTreatAsEsm`, `NODE_OPTIONS=--experimental-vm-modules`
- `got` v12 changelog — switch from `http` to `undici` as default dispatcher
- `nock` README — known limitation: does not intercept `undici`/`fetch`
- W3C CORS spec — credentialed requests and `Access-Control-Allow-Origin: *` incompatibility
- OpenRTB 2.x spec — `tmax` unit definition (milliseconds)
- `prebid-server-go` source — `exchange/exchange.go`, `usersync/`, `currency/`, `gdpr/` packages
- Go language spec — nil interface vs nil pointer distinction
- Node.js `AsyncLocalStorage` documentation — async context propagation alternative to Go `context`
