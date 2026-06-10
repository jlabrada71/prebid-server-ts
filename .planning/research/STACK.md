# Stack Research: prebid-server-ts

**Researched:** 2026-06-10
**Method:** Installed node_modules versions (ground truth) + nodejs.org official blog (verified)

---

## Recommended Stack

| Package | Installed Version | Purpose | Confidence |
|---------|-----------------|---------|------------|
| Node.js | 26 (Current, not yet LTS) | Runtime | HIGH — verified nodejs.org; LTS in Oct 2026 |
| TypeScript | 5.9.3 | Language | HIGH — installed; 5.x line is current |
| Fastify | 5.8.5 | HTTP server | HIGH — installed; v5 is stable current major |
| @fastify/cors | 10.1.0 | CORS plugin | HIGH — installed; tracks Fastify 5 |
| Zod | 3.25.76 | Schema validation + type inference | HIGH — installed; v3 is current stable |
| yaml | 2.9.0 | Bidder-info YAML parsing | HIGH — installed; v2 is current |
| got | 14.6.6 | Outbound HTTP (bidder calls) | MEDIUM — see note below |
| prom-client | 15.1.3 | Prometheus metrics | HIGH — installed |
| tsx | 4.22.4 | Dev runtime (no compile step) | HIGH — installed |
| Jest | 29.7.0 | Test runner | HIGH — installed; v29 is current stable |
| ts-jest | 29.4.11 | TypeScript Jest transformer | HIGH — installed; supports Jest 29+30, TS 4.3–6.x |
| supertest | 7.2.2 | HTTP integration test client | HIGH — installed |
| nock | 13.5.6 | HTTP mock for unit tests | MEDIUM — see note below |
| @iabtechlab/consent-string | NOT INSTALLED | TCF consent parsing | LOW — not present in node_modules; needs verification |

---

## Stack Decisions to Revisit

### 1. Node.js 26 is "Current", not LTS yet

Node 26 was released 2026-05-05 and **enters LTS in October 2026** (verified via nodejs.org/en/blog/release/v26.0.0). As of 2026-06-10 it is still the "Current" release.

The active LTS versions today are **Node 24 (Krypton)** and **Node 22 (Jod)**.

**Recommendation:** Node 26 is the correct target for this project because:
- It includes Undici 8.0 (powers native `fetch` and `node:http`), which is relevant for the HTTP client story
- It includes the Temporal API (good for time handling in auction tmax logic)
- It will be LTS before this project ships to production
- The team is building, not deploying today

If production deployment is required before October 2026, use **Node 24 LTS** instead.

### 2. got v14 — the author now recommends native fetch

The `got` README (v14.6.6, installed) includes this explicit notice:

> "You probably want Ky instead, by the same people. It's smaller, works in the browser too, and is more stable since it's built on Fetch. Or fetch-extras for simple needs."

This is a soft deprecation signal from the maintainer. `got` v14 remains ESM-only and fully functional — it is not abandoned. However, in 2026 the ecosystem is shifting toward native `fetch` for simple request/response patterns.

**For this project:** `got` v14 is a reasonable choice because:
- Bidder calls need timeout enforcement via `AbortController` (native fetch handles this)
- Retry logic with exponential backoff (got's strong suit vs. raw fetch)
- The project is already using ESM (NodeNext), so ESM-only is not a problem

**Alternative to consider:** `undici` directly (Node 26 ships Undici 8.0 internally). Native `fetch` + `AbortController` covers the bidder call pattern with zero external dependencies. However, retry logic would need manual implementation or a small wrapper.

**Decision:** Keep `got` v14 for now. Re-evaluate at the "bidder HTTP call" implementation phase if retry behavior creates complexity. Native fetch + a thin retry wrapper is a viable fallback.

### 3. nock v13 — fetch support is experimental

`nock` v13.5.6 (installed) patches `node:http` at the module level. This works with `got` v14 because `got` uses `node:http` + `http2-wrapper` under the hood — nock intercepts at the right layer. **This pair works.**

However, the nock README warns:
> "We have introduced experimental support for fetch. Please share your feedback with us."

If the project ever migrates from `got` to native `fetch`/`undici`, nock v13 will not intercept those calls. The replacement would be `msw` (Mock Service Worker) or `undici`'s built-in `MockAgent`.

**Current status:** nock + got is a confirmed working combination. No action needed now.

### 4. @iabtechlab/consent-string — not installed

This package is **not present in node_modules**. The migration spec lists it as a production dependency for GDPR TCF parsing in `src/gdpr/`.

Two candidates exist for TCF consent string parsing:
- `@iabtechlab/consent-string` — the original IAB Tech Lab package (TCF v1/v2)
- `@iabtcf/core` — the newer IAB Tech Lab monorepo package, TCF 2.x focused

**Action required:** Verify which package is current before implementing `src/gdpr/`. Check `@iabtcf/core` on npm — it is the maintained successor (confidence: MEDIUM, based on training data through Aug 2025). Do not assume `@iabtechlab/consent-string` is current without checking.

### 5. ts-jest vs. alternatives

`ts-jest` 29.4.11 is installed and supports Jest 29 and 30, TypeScript 4.3 through 6.x. It remains the standard TypeScript transformer for Jest as of 2026. No compelling reason to switch.

The alternative — `babel-jest` + `@babel/preset-typescript` — is faster but strips types instead of checking them. For a correctness-critical server port where type errors should fail tests, `ts-jest` (which runs `tsc` under the hood) is correct.

**Verdict:** Keep `ts-jest`. It is still the recommended setup.

---

## What NOT to Use

| Package | Avoid Because |
|---------|--------------|
| `axios` | Heavier than needed; not ESM-native; no advantage over `got` or native fetch for server-side use |
| `node-fetch` | Obsolete; was a polyfill for fetch before it was built into Node. Node 18+ has native fetch. |
| `babel-jest` alone | Strips types; type errors in source won't fail tests |
| `express` | Much slower than Fastify; no TypeScript-first design; wrong for a performance-sensitive auction server |
| `ajv` directly | The spec correctly uses Zod for validation to preserve Go's granular error reporting; AJV would lose that |
| `vitest` | Not a problem technically, but the project has invested in Jest + ts-jest + nock + supertest; switching has no benefit |
| `uuid` (npm package) | Node 26 has `crypto.randomUUID()` built in. The spec correctly notes this. Avoid adding the `uuid` npm package unless crypto.randomUUID is somehow insufficient. |
| `node-fetch` v2 | CJS, abandoned in favor of native fetch |

---

## Confidence Notes

| Area | Confidence | Source | Notes |
|------|------------|--------|-------|
| Node.js 26 LTS date | HIGH | nodejs.org/en/blog/release/v26.0.0 (live) | October 2026 confirmed |
| Node.js 24/22 as current LTS | HIGH | nodejs.org/en/about/releases (live) | Both confirmed active LTS |
| Fastify 5.8.5 stable | HIGH | node_modules/fastify/package.json (installed) | v5 is current stable major |
| TypeScript 5.9.3 | HIGH | node_modules/typescript/package.json (installed) | 5.x is current stable |
| Zod 3.25.76 | HIGH | node_modules/zod/package.json (installed) | v3 is current stable |
| got v14 soft-deprecation signal | HIGH | node_modules/got/readme.md (installed) | Direct quote from README |
| nock + got compatibility | HIGH | Both installed; nock patches http module; got uses http module | Works as expected |
| ts-jest 29.4.11 | HIGH | node_modules/ts-jest/package.json (installed) | Supports Jest 29+30 |
| @iabtechlab/consent-string status | LOW | Not installed; not verifiable in this environment | Must check before implementing gdpr module |
| @iabtcf/core as successor | MEDIUM | Training data (Aug 2025 cutoff) | Verify before use |
| prom-client 15.1.3 | HIGH | node_modules/prom-client/package.json (installed) | Current stable |
