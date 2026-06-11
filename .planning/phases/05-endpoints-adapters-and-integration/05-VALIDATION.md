---
phase: 5
slug: endpoints-adapters-and-integration
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-11
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.8 (Wave 1 installs — replaces Jest 29) |
| **Config file** | `vitest.config.ts` (Wave 1 creates this file) |
| **Quick run command** | `npx vitest run test/unit` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~20 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run test/unit`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 01 | 1 | TOOL-02 | — | N/A | migration | `npx vitest run` | ✅ migrate | ⬜ pending |
| 05-01-02 | 01 | 1 | TOOL-02 | — | N/A | migration | `npx vitest run` | ✅ migrate | ⬜ pending |
| 05-01-03 | 01 | 1 | TOOL-02/03 | — | N/A | config | `npx tsc --noEmit` | ✅ update | ⬜ pending |
| 05-02-01 | 02 | 2 | ENDP-11 | T-input-val | tag_id non-empty | integration | `npx vitest run test/integration/simple_endpoints.test.ts` | ✅ expand | ⬜ pending |
| 05-02-02 | 02 | 2 | ENDP-12 | T-dos | body size limit | integration | `npx vitest run test/integration/simple_endpoints.test.ts` | ✅ expand | ⬜ pending |
| 05-02-03 | 02 | 2 | ENDP-13 | — | 204 when analytics off | integration | `npx vitest run test/integration/simple_endpoints.test.ts` | ✅ expand | ⬜ pending |
| 05-02-04 | 02 | 2 | ENDP-14 | — | N/A | integration | `npx vitest run test/integration/simple_endpoints.test.ts` | ✅ expand | ⬜ pending |
| 05-03-01 | 03 | 3 | ENDP-02 | T-input-val | tag_id required | integration | `npx vitest run test/integration/amp.test.ts` | ❌ Wave 3 | ⬜ pending |
| 05-03-02 | 03 | 3 | ENDP-03 | — | N/A | integration | `npx vitest run test/integration/video.test.ts` | ❌ Wave 3 | ⬜ pending |
| 05-04-01 | 04 | 4 | ADPT-01 | — | N/A | unit | `npx vitest run test/unit/adapters/appnexus.test.ts` | ❌ Wave 4 | ⬜ pending |
| 05-04-02 | 04 | 4 | ADPT-02 | — | N/A | unit | `npx vitest run test/unit/adapters/rubicon.test.ts` | ❌ Wave 4 | ⬜ pending |
| 05-04-03 | 04 | 4 | TOOL-03 | — | msw intercepts got | unit | `npx vitest run test/unit/adapters/http_adapted_bidder.test.ts` | ❌ Wave 4 | ⬜ pending |
| 05-05-01 | 05 | 5 | EXCH-04 | — | errors not silently dropped | unit | `npx vitest run test/unit/exchange/exchange.test.ts` | ✅ expand | ⬜ pending |
| 05-05-02 | 05 | 5 | TEST-02 | — | N/A | unit | `npx vitest run test/unit/exchange/fixture.test.ts` | ❌ Wave 5 | ⬜ pending |
| 05-05-03 | 05 | 5 | TEST-03 | — | N/A | integration | `npx vitest run test/integration/` | ✅ expand | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest.config.ts` — replaces jest.config.js; required before any Vitest command runs (Wave 1)
- [ ] `test/mocks/node.ts` — msw server singleton shared by adapter tests (Wave 1)
- [ ] `test/unit/adapters/appnexus.test.ts` — covers ADPT-01 (Wave 4)
- [ ] `test/unit/adapters/rubicon.test.ts` — covers ADPT-02 (Wave 4)
- [ ] `test/unit/adapters/http_adapted_bidder.test.ts` — covers TOOL-03 HTTP layer (Wave 4)
- [ ] `test/integration/amp.test.ts` — covers ENDP-02 (Wave 3)
- [ ] `test/integration/video.test.ts` — covers ENDP-03 (Wave 3)
- [ ] `test/unit/exchange/fixture.test.ts` — covers TEST-02 Go fixture runner (Wave 5)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| vtrack proxy to prebid-cache | ENDP-12 | Requires live prebid-cache service; stub returns 501 in Phase 5 | Start prebid-cache, send POST /vtrack?a=acct with valid puts body, assert UUID returned |
| rubicon XAPI Basic Auth header | ADPT-02 | Real rubicon endpoint not available; unit test mocks response | Use msw to verify `Authorization: Basic …` header is present on outbound request |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-06-11
