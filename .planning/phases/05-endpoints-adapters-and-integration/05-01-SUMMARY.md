# Plan 05-01 Summary: Toolchain Migration (Jest→Vitest, nock→msw)

**Status:** Complete
**Completed:** 2026-06-11
**Self-Check:** PASSED

## What Was Built

Migrated the test toolchain from Jest+nock to Vitest+msw before any new tests are written.

- **Vitest 4.1.8** installed — native ESM, Node 26 TypeScript stripping, no NODE_OPTIONS workaround
- **msw 2.14.6** installed — intercepts undici/native-fetch, compatible with got v14
- **@fastify/static 9.1.3** installed — required for Wave 2 static file serving (ENDP-14)
- **Jest, ts-jest, @types/jest, nock, supertest, @types/supertest** removed from devDependencies
- **vitest.config.ts** created at project root with `globals: true`, `environment: 'node'`, `include: ['test/**/*.test.ts']`
- **jest.config.js** deleted
- **test/mocks/node.ts** created — shared msw `setupServer()` singleton for adapter unit tests
- **CLAUDE.md** updated — Vitest/msw added to Recommended Stack, stale vitest-avoid row removed

## Verification

```
npx vitest run → 21 test files, 128 tests — all PASSED (643ms)
```

## Deviations

- `experimental.viteModuleRunner: false` omitted from vitest.config.ts — pure Node ESM mode requires `.js` extensions in imports, but existing test files use extensionless imports. Vitest's default resolver handles `.ts` files correctly without this flag.

## key-files

### created
- vitest.config.ts
- test/mocks/node.ts

### modified
- package.json (deps + scripts)
- CLAUDE.md

### deleted
- jest.config.js

## Requirements Addressed
- TOOL-02: Vitest configured as test runner ✓
- TOOL-03: msw v2 installed (HTTP mock compatible with got v14) ✓
