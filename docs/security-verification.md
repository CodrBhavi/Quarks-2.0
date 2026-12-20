# QUARKS — Independent Security Fix Verification

- Verification date: 2026-12-20
- Verifier: independent review (did not write the fixes)
- Branch: `quarks-2-main`
- HEAD: `a5fce35` ("fix: remove inner-HTML sink and production error logging")
- Pre-security baseline commit used for diffs: `3101ef0` ("Merge Quarks-2.0 initial history with project") — the last commit before the first security commit (`4a7c9b1`).
- Engine baseline diff range: `3101ef0..HEAD` and `a5fce35 -- <engine paths>`.

## 0. Important: the claimed reports are missing

STEP 1 asked for `docs/security-findings.md`, `docs/security-threat-model.md`, and
`docs/SECURITY.md`. **None of these files exist on any branch or anywhere in git
history.**

```
$ git ls-tree -r --name-only HEAD docs
docs/AUTH_AND_DATABASE.md docs/EDITABLE_OPENQASM.md docs/PROJECT_DATA_MODEL.md
docs/WINDOWS_SETUP.md docs/architecture.md docs/build-verification.md
docs/building.md docs/protocol-v1.md docs/redesign-audit.md

$ for b in main quarks-2-main staging; do git ls-tree -r --name-only $b | grep -i security; done
quarks-2-main: frontend/src/security/*  frontend/src/lib/security/headers.ts   (code only, no docs)
```

Therefore the findings table below is **reconstructed from the six security commits
and the tests they add**, not from a written report. I could not confirm any written
claim, severity label, or "Accepted / Needs decision" entry. This is a deliverable
gap, not a runtime vulnerability. See Verdict.

## 1. Findings table (reconstructed) and verified status

| ID | Finding (from commit) | Severity (inferred) | Claimed | Verified status |
|----|-----------------------|---------------------|---------|-----------------|
| Q-01 | Vulnerable frontend dependencies (`4a7c9b1`) | High | Fixed | **VERIFIED FIXED** |
| Q-02 | Project listing not scoped to signed-in owner (`4c7c27b`) | High | Fixed | **VERIFIED FIXED** (code + RLS; live auth not exercised) |
| Q-03 | Untrusted drafts / circuit inputs / QASM imports not validated (`57ba0f1`) | High | Fixed | **VERIFIED FIXED** |
| Q-04 | Simulation requests / trajectory work unbounded (`7a8be84`) | High | Fixed | **VERIFIED FIXED** |
| Q-05 | Missing/strict browser security headers and CSP (`7c838de`) | Medium | Fixed | **VERIFIED FIXED** |
| Q-06 | Raw inner-HTML sink + production error logging (`a5fce35`) | High | Fixed | **VERIFIED FIXED** |

No finding is marked Mitigated/Accepted in code or commits.

## 2. What actually changed

```
$ git diff 3101ef0..HEAD --stat
 26 files changed, 805 insertions(+), 134 deletions(-)
  (package-lock/package.json, _headers, vite.config, src/lib/security/headers.ts,
   features/circuit/model.ts, lib/quarks/{types,preferences}.ts, parseOpenQasm.ts,
   SimulationAdapter.ts, supabaseProjectRepository.ts, App/EditorPage/main/error-boundary/chart,
   5 new src/security/*.test.* files, updated Supabase + pendingAction tests)
```

Root-cause checks:
- Q-06: `dangerouslySetInnerHTML` was **removed** from `ChartStyle`; CSS is built from
  sanitized id/key/color and rendered as React text (`<style>{css}</style>`). Not hidden.
- Q-05: a shared header builder is used by dev server, preview server, and `_headers`.
  Production CSP has no `unsafe-eval` and no script `unsafe-inline`.
- Q-03/Q-04: real guards added (size/gate/name caps, `validateSimulationInput`, work budget,
  run re-entrancy guard), not just UI limits.
- Q-02: server call now filters `.eq('owner_id', ownerId)` and RLS policy
  `using (visibility = 'public' or owner_id = auth.uid())` is present in
  `supabase/migrations/20261219120000_init_auth_projects.sql`.

Suspicious-change scan of the full diff (suppressions/loosened checks):

```
$ git diff 3101ef0..HEAD | grep -nE "eslint-disable|@ts-ignore|@ts-expect-error|as any|: any|audit"
(no matches)
```

No test, lint rule, or security check was weakened or removed. No new runtime
dependency was added; deps were removed (`zod`, `@hookform/resolvers`) and one
transitive override pinned (`postcss-selector-parser@6.1.6`). No CSP/header relaxation.

## 3. Re-test of exports (revert test) — do the added tests catch a regression?

Each fix was temporarily reverted in place, its test run, then restored with
`git checkout -- .` (working tree was clean before and after).

| Reverted fix | Test file | Result |
|---|---|---|
| CSP `frame-ancestors 'none'` → `'self'` | `headers.test.ts` | **FAIL** (2 tests) — caught |
| Re-add `dangerouslySetInnerHTML` in chart | `staticSinks.test.ts` | **FAIL** — caught |
| Remove `shots > MAX_SHOTS` guard | `simulationLimits.test.ts` | **FAIL** — caught |
| Raise QASM size limit 10x | `inputAndStorage.test.ts` | **FAIL** — caught |
| Remove draft `gates.length > MAX_GATES` line | `inputAndStorage.test.ts` | pass — see note |

Note: the draft gate-count line in `normalizeUiCircuit` is redundant defense-in-depth;
`generateOpenQasm` → `validateCircuit` still enforces `MAX_GATES`, so the behavior stays
safe after its removal. Not a gap.

## 4. Independent attack tests (new, not copies)

New test file `frontend/src/security/zz-verifier-attack.test.tsx` (15 tests, run then
deleted) used payloads the earlier agent did not: `"><svg onload=…>`, `javascript:`
strings, a polyglot, `<math><mtext>…<mglyph><style>` mXSS, NUL/control chars, `</style>`
break-outs, `__proto__`/`constructor` injection, duplicate JSON keys, 2000-deep nested
JSON, 5 MB JSON, zero-byte file, NaN/Infinity/1e308/negative values.

```
$ npx vitest run src/security/zz-verifier-attack.test.tsx
 ✓ 15 tests passed
```

Confirmed: hostile names render as escaped text (no `<img>/<svg>/<script>`, no
`href="javascript:"`); `ChartStyle` output is inert; QASM comments/names never emit HTML;
`__proto__`/`constructor` do not pollute `Object.prototype`; corrupt/hostile localStorage
recovers to `[]`; 100000-gate circuits are rejected before WASM.

## 5. Fresh scans and build

```
$ npm ci            → added 385 packages, found 0 vulnerabilities
$ npm audit         → found 0 vulnerabilities            (0 High/Critical)
$ npm run typecheck → exit 0 (strict TS)
$ npm test          → 13 files, 70 tests passed
$ npm run build     → exit 0, built in 16.38s
```

`dist/` checks:
- Source maps: `find dist -name '*.map' | wc -l` → `0`
- No `service_role`/`SUPABASE_SERVICE`/`sk_live`/`AKIA`/private-key markers in `dist/`
- No JWT/`eyJ…` token baked into `dist/`
- `console.log/warn/error` in `dist/` come from libraries; app source has none
  (`staticSinks.test.ts` enforces this).

Secret scan:
- `gitleaks`, `trufflehog`, `semgrep` are **not installed** in this environment, so those
  tools were not run. A regex scan of the working tree and full history found no
  secrets:
  ```
  $ git grep -nIE "service_role|SUPABASE_SERVICE|sk_live_|AKIA[0-9A-Z]{16}|BEGIN (RSA|EC|OPENSSH) PRIVATE KEY|eyJhbGciOi" -- . ':!*package-lock.json'
  (no matches, excluding example/placeholder text)
  $ git log -p --all | grep -icE "service_role|sk_live|AKIA…|BEGIN … PRIVATE"  → 0
  ```
- `frontend/.env.local` exists locally but is **gitignored and not tracked**
  (`git ls-files | grep .env` → only `.env.example`). No value is printed here.

## 6. Live header check (`vite preview` on 127.0.0.1:5173)

```
$ curl -sS -D - -o /dev/null http://127.0.0.1:5173/
HTTP/1.1 200 OK
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval';
  style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:;
  connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co;
  worker-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'self';
  form-action 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Cross-Origin-Opener-Policy: same-origin
```

- `script-src` has **no** `unsafe-eval` and **no** `unsafe-inline` (only `wasm-unsafe-eval`,
  required for the WASM engine). `style-src 'unsafe-inline'` is present; needed for
  Tailwind/inline styles and lower risk than script inline. `frame-ancestors 'none'`
  present.
- Browser smoke test (Chromium): landing page renders, CSS/fonts 200, **no console
  errors, no CSP violations**. In page context, `WebAssembly.instantiate` of the engine
  module was **allowed to compile** by the CSP (it only failed later on missing host
  imports, not a CSP refusal — proving `wasm-unsafe-eval` works).

## 7. Engine / regression integrity

- Engine diff is **empty** (critical requirement met):
  ```
  $ git diff 3101ef0..HEAD -- src include CMakeLists.txt '*.cmake' '*.cpp' '*.hpp' '*.h' '*.c'
  (empty)
  $ git diff a5fce35 -- <same paths> | wc -l → 0
  ```
- Engine integration tests run against the real C++/WASM module (`isMock === false`):
  - `X|0⟩ → |1⟩`, `H → 50/50`, `X·X → |0⟩`, CNOT → `|11⟩`
  - Bell ≈ 50% `|00⟩` / 50% `|11⟩`, others 0
  - GHZ(3) ≈ 50% `|000⟩` / 50% `|111⟩`
  - probabilities sum to 1 (`engineIntegration.test.ts`, 7 tests pass)
- All 70 existing tests pass (13 files).

## 8. What I could not test / residual risk

- **The editor UI requires sign-in.** I could not manually build a circuit, open the
  probability chart, statevector, or QSphere in the browser. Their behavior is covered
  only by unit/integration tests and the real-WASM engine tests, not a live click-through.
- The earlier agent's **findings/threat-model/SECURITY docs are absent**, so claimed
  severities and any "Accepted" decisions cannot be confirmed.
- **ZAP, Semgrep, ESLint (with security plugin), gitleaks, trufflehog are not installed**
  and no Docker is available. No ZAP baseline, no Semgrep, no dedicated secret scanner was
  run. `package.json` has no ESLint config at all. Secret scanning used regex heuristics.
- Q-02 (owner scoping) was verified by code inspection plus the committed RLS policies;
  I did not exercise a real cross-user session against Supabase.
- `style-src 'unsafe-inline'` remains (justified; not script).
- `parseCircuitFile` has no size cap of its own; the only UI import path (`.qasm`) is
  capped at 256 KiB. Low residual DoS risk if a JSON import entry point is added later.
- No scan can prove perfect security.

## Verdict

**PASS** on the security state, with blockers to close:

- All Critical/High findings (Q-01…Q-04, Q-06) are verified fixed; Q-05 (Medium) verified.
- `npm audit` reports 0 vulnerabilities (no High/Critical).
- 70/70 existing tests + 15/15 independent attack tests pass; added tests fail when the
  fix is reverted (5 of 5 meaningful reverts caught).
- Production build has no source maps and no leaked secrets; CSP/headers are live and
  strict.
- The C++ engine / WASM / CMake diff is empty.

**Blockers the owner must decide on (do not affect runtime security):**
1. `docs/security-findings.md`, `docs/security-threat-model.md`, `docs/SECURITY.md` do not
   exist — the earlier agent's written report cannot be trusted or reproduced.
2. Re-run a real ZAP baseline, Semgrep, and gitleaks/trufflehog in an environment where
   those tools exist, and do an authenticated browser smoke test of the editor, charts,
   and QSphere.
