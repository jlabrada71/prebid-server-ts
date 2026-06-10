<!-- GSD:project-start source:PROJECT.md -->
## Project

**prebid-server-ts**

A TypeScript port of `prebid-server-go` — a production-grade OpenRTB2 auction server. Designed as a drop-in behavioral replacement with full parity on core routes and auction engine, while unlocking Node.js ecosystem advantages (JS-native adapters, Node tooling, team expertise).

**Core Value:** The server handles an OpenRTB2 auction request end-to-end with identical behavior to the Go reference implementation — same request validation, same auction logic, same response shape.

### Constraints

- **Tech stack**: Node.js 26 LTS, TypeScript 5.x (strict, NodeNext), Fastify 5, Zod 3 — decided upfront in migration design
- **Behavioral parity**: TypeScript server must produce identical responses to Go for all covered routes — Go fixtures are the test oracle
- **No global singletons**: All state flows through the Router object (mirrors Go's design)
- **ESM**: Native ESM modules — relative imports with `.js` extension
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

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
## Stack Decisions to Revisit
### 1. Node.js 26 is "Current", not LTS yet
- It includes Undici 8.0 (powers native `fetch` and `node:http`), which is relevant for the HTTP client story
- It includes the Temporal API (good for time handling in auction tmax logic)
- It will be LTS before this project ships to production
- The team is building, not deploying today
### 2. got v14 — the author now recommends native fetch
- Bidder calls need timeout enforcement via `AbortController` (native fetch handles this)
- Retry logic with exponential backoff (got's strong suit vs. raw fetch)
- The project is already using ESM (NodeNext), so ESM-only is not a problem
### 3. nock v13 — fetch support is experimental
### 4. @iabtechlab/consent-string — not installed
- `@iabtechlab/consent-string` — the original IAB Tech Lab package (TCF v1/v2)
- `@iabtcf/core` — the newer IAB Tech Lab monorepo package, TCF 2.x focused
### 5. ts-jest vs. alternatives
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
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, or `.github/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
