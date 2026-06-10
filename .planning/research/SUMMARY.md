# Research Summary: prebid-server-ts

**Synthesized:** 2026-06-10

---

## Recommended Stack

| Package | Version | Notes |
|---------|---------|-------|
| Node.js | 26 (Current → LTS Oct 2026) | Use Node 24 LTS if production ships before Oct 2026 |
| TypeScript | 5.9.3 | strict + NodeNext; `exactOptionalPropertyTypes` + `noUncheckedIndexedAccess` enabled |
| Fastify | 5.8.5 | v5 stable; do not mix v4 docs |
| @fastify/cors | 10.1.0 | Must configure origin-reflection (not `*`) for credentialed cookie sync |
| Zod | 3.25.76 | Boundary validation only — do not re-validate inside exchange/modules |
| yaml | 2.9.0 | Parses YAML as-is (snake_case); `BidderInfo` type must use snake_case keys |
| got | 14.6.6 | Keep for now; maintainer soft-deprecated in favor of native fetch — re-evaluate after load testing |
| prom-client | 15.1.3 | No issues |
| tsx | 4.22.4 | Dev only — not a type-correctness signal; run `tsc --noEmit` in CI |
| Jest | 29.7.0 | Requires `NODE_OPTIONS='--experimental-vm-modules'` for ESM |
| ts-jest | 29.4.11 | `useESM: true` required; `moduleNameMapper` to rewrite `.js` → `.ts` |
| nock | 13.5.6 | **REPLACE BEFORE FIRST TEST** — does not intercept `got` v12+ (undici backend). Use `msw` v2 or `undici.MockPool` |
| @iabtechlab/consent-string | NOT INSTALLED | **Verify `@iabtcf/core` on npm before implementing `src/gdpr/`** |

**Changes from migration design spec:**
- `nock` does not intercept `got` v12+ requests — must be replaced with `msw` v2 or `undici.MockPool` before any bidder unit tests are written
- `@iabtechlab/consent-string` is not installed; confirm `@iabtcf/core` as its maintained successor before the GDPR phase
- `got` v14 has a soft deprecation signal; document `undici` as the migration path if load testing reveals HTTP overhead

---

## Table Stakes Features

**Endpoints (day-one integration tests):**
- `POST /openrtb2/auction` — must be correct before anything else matters
- `GET /status` — must return 200 before a load balancer routes any traffic
- `GET /info/bidders` and `GET /bidders/params` — Prebid.js calls these at init; failure blocks all client-side usage
- `POST /openrtb2/amp`, `POST /openrtb2/video`, `POST /cookie_sync`, `GET /setuid`, `GET /getuids`, `GET /vtrack`, `GET /event`, `GET /static/*`

**Auction pipeline (all mandatory):**
- Correct stored request merge order: parse → merge stored request → merge defaults → validate → auction
- `Promise.allSettled()` fan-out with `signal` passed to every `got` call — slow bidders must not block; timed-out bidders must not leak sockets
- `ext.prebid.responsetimemillis` populated — omitting it is immediately visible to ad ops in browser console
- `ext.errors` and `ext.seatnonbids` populated from `rejected` allSettled results
- Price buckets via `Math.floor` not `Math.round` — rounding divergence breaks targeting keys
- `AbortController` signal threaded through entire `holdAuction` including stored request fetch, cleared in `finally`
- HTTP 400 for `BadInput`, HTTP 500 for `BadServer` — never HTTP 200 with error body for invalid requests
- `bid.ext.prebid.type` set on every bid (`banner`/`video`/`native`/`audio`)
- Bidder names normalized to lowercase in all response fields

**Privacy (required, not optional):**
- GDPR/TCF2: omit non-consented bidders before calling them, not after
- CCPA, GPP (`regs.gpp`/`regs.gpp_sid`), COPPA
- Activity framework gating must match Go's `ActivityControl` logic

**User sync:**
- `uids` cookie with `SameSite=None; Secure` — missing `Secure` silently breaks Chrome 80+
- CORS with origin-reflection (not `*`) for credentialed requests

**Infrastructure:**
- Currency conversion with Go-identical 4-decimal rounding and stale-rate detection
- `shutdown()` clearing all `setInterval` timers (currency, GVL refresh)

---

## Architecture Guidance

1. **Strict dependency layering — phases cannot be reordered.** `errortypes/util/openrtb_ext/config` → supporting modules → `exchange` → `endpoints/router/server` → `adapters`. Each layer must be stable before the next can be integration-tested.

2. **Zod at the boundary only; TypeScript types internally.** Use `z.safeParse()` at every HTTP boundary. Use `z.discriminatedUnion()` over `z.union()` where a discriminant exists. Define all schemas at module load time, never inside handlers.

3. **AbortController must be threaded explicitly through every I/O path.** Signal must reach `got` options, `stored_requests.fetch()`, and any hook I/O. Timer cleared in `finally`. Hooks are fire-and-forget, not awaited.

4. **Keep all Fastify routes at root scope; use constructor injection not `fastify.decorate()`.** Fastify 5 plugin encapsulation is strict — decorators inside a `register()` scope are invisible to siblings.

5. **Serialization discipline from day one.** Every Go `omitempty` field → optional TypeScript field. Use `undefined` (not `null`). `exactOptionalPropertyTypes` makes `obj.field = undefined` a compile error — use `delete obj.field`. YAML `BidderInfo` uses snake_case keys matching the YAML files.

---

## Top Pitfalls to Avoid

| # | Pitfall | Impact | Phase |
|---|---------|--------|-------|
| 1 | **`nock` does not intercept `got` v12+ (undici) requests** — mocks silently fall through to real network | Entire test suite unreliable from day one | Toolchain bootstrap — before first test |
| 2 | **Jest ESM not configured** (`NODE_OPTIONS`, `moduleNameMapper`, `useESM: true`) | No tests run at all | Toolchain bootstrap — before first test |
| 3 | **AbortController signal not passed to `got`** — in-flight bidder calls continue after tmax | Socket exhaustion under load | Exchange engine |
| 4 | **`allSettled()` rejected branch not wired to `ext.errors`** — adapter failures invisible | Adapter bugs invisible in production | Exchange fan-out |
| 5 | **Stored request merge order wrong** (validate before merge) — AMP/video requests fail | AMP/video broken for affected publishers | Endpoint implementation |
| 6 | **CORS `credentials: true` + wildcard `*` origin** — W3C spec rejects this combination | All cookie sync fails silently in browsers | Router/CORS configuration |
| 7 | **`setInterval` not cleared on shutdown** — Jest hangs; Kubernetes graceful shutdown fails | Flaky CI; broken production shutdown | `src/currency/` and `src/gdpr/` |

Additional: wrong price bucket rounding (`Math.round` vs `Math.floor`); `SameSite=None` missing `Secure`; `@iabtechlab/consent-string` not installed.

---

## Open Questions Before Planning

1. **Mock library:** Replace `nock` with `msw` v2 or `undici.MockPool`? Must decide before toolchain bootstrap.
2. **TCF library:** Confirm `@iabtcf/core` as the `@iabtechlab/consent-string` replacement before starting `src/gdpr/`.
3. **Node.js 26 vs 24 LTS:** If production ships before October 2026, runtime target changes. Decide before CI is configured.
4. **Third adapter scope:** AppNexus + Rubicon don't cover native-only or alias patterns. Is a third adapter needed to validate the interface, or deferred?
5. **OpenRTB 2.6 scope:** GPP and `bid.mtype` — table stakes for US compliance or deferred?

---

## Confidence

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All packages verified from installed `node_modules` |
| Features | HIGH | Go server behavior and Prebid.js contracts well-documented |
| Architecture | MEDIUM-HIGH | Patterns established; phase sequencing is a design judgment |
| Pitfalls | HIGH | Draws on documented Node.js, Fastify 5, Zod 3, W3C CORS spec |
| `@iabtcf/core` as TCF library | MEDIUM | Must verify on npm |
| `got` performance ceiling | MEDIUM | Requires load testing to confirm |

**Overall: HIGH.** Two MEDIUM items require pre-implementation verification: TCF library selection and HTTP mock library selection. The nock/got incompatibility is the highest-risk toolchain issue.

---

## Roadmap Implications

Suggested 5-phase structure:

1. **Toolchain bootstrap** — Resolve nock/got incompatibility and Jest ESM configuration before any other work
2. **Foundation** (`errortypes`, `util`, `openrtb_ext` types, `config`) — Lock data shapes and conventions
3. **Supporting modules** (`currency`, `gdpr`, `privacy`, `usersync`, `stored_requests`, `metrics`, `analytics`, `hooks`, `floors`) — Leaf modules, can be built in sequence
4. **Exchange engine** (`adapters` interface + `exchange`) — Core auction pipeline with fixture tests against Go outputs
5. **Endpoints + adapters** — Wiring layer + AppNexus/Rubicon concrete implementations
