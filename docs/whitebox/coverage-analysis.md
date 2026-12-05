# Phase 5–6 — Test Execution and Coverage Analysis

Project: **Starshop**

Execution date: 2026-12-05

## 1. Commands executed

| Command | Result |
| --- | --- |
| `npm run test:run` | **10 test files passed, 105 tests passed** |
| `npm run test:coverage` | **10 files fully covered**, LCOV + HTML generated |
| `npm run lint` | **Fails before linting** — pre-existing ESLint 10 / `FlatCompat` incompatibility (see §7) |
| `npm run build` | **Fails at TypeScript check** — pre-existing missing `xlsx` module (see §7) |
| `npx tsc --noEmit` | Only the pre-existing `xlsx` error remains (test files type-check cleanly) |

Coverage artifacts:

- `coverage/index.html`
- `coverage/lcov.info`
- `coverage/lcov-report/`

## 2. Coverage scope (important)

Coverage is measured **only for the 10 modules explicitly selected in `module-audit.md` and `test-plan.md`**:

1. `src/app/utils/formatRupiah.ts`
2. `src/app/utils/greetingTime.ts`
3. `src/app/utils/getcategory.ts`
4. `src/app/utils/dashboardStats.ts`
5. `src/hooks/useProductFilter.ts`
6. `src/hooks/useProductOperations.ts`
7. `src/hooks/useNewsOperations.ts`
8. `src/hooks/useTransaction.ts`
9. `src/app/api/create-topup/route.ts`
10. `src/app/api/upload-proof/route.ts`

This is **not** whole-application coverage. Out-of-scope modules are listed in §6 and were deliberately excluded with reasons.

## 3. Coverage summary (selected scope)

| Metric | Covered | Total | % |
| --- | ---: | ---: | ---: |
| Statements | 251 | 251 | **100%** |
| Branches | 139 | 139 | **100%** |
| Functions | 39 | 39 | **100%** |
| Lines | 229 | 229 | **100%** |

## 4. Coverage per module

Numbers below come from `coverage/lcov.info` (`LF/LH`, `BRF/BRH`, `FNF/FNH`).

| Module | Lines | Branches | Functions | Coverage |
| --- | --- | --- | --- | --- |
| `src/app/api/create-topup/route.ts` | 52/52 | 57/57 | 3/3 | **100%** |
| `src/app/api/upload-proof/route.ts` | 46/46 | 37/37 | 4/4 | **100%** |
| `src/app/utils/dashboardStats.ts` | 3/3 | 2/2 | 1/1 | **100%** |
| `src/app/utils/formatRupiah.ts` | 2/2 | 0/0 | 1/1 | **100%** |
| `src/app/utils/getcategory.ts` | 2/2 | 0/0 | 2/2 | **100%** |
| `src/app/utils/greetingTime.ts` | 10/10 | 5/5 | 1/1 | **100%** |
| `src/hooks/useNewsOperations.ts` | 40/40 | 12/12 | 9/9 | **100%** |
| `src/hooks/useProductFilter.ts` | 8/8 | 4/4 | 3/3 | **100%** |
| `src/hooks/useProductOperations.ts` | 48/48 | 16/16 | 11/11 | **100%** |
| `src/hooks/useTransaction.ts` | 18/18 | 6/6 | 4/4 | **100%** |

### Highest coverage module

All 10 selected modules are tied at **100%** for statements, branches, functions, and lines. The most branch-complex module that still reaches 100% is `create-topup/route.ts` with **57 branches**.

### Lowest coverage module

No selected module is below 100%, so there is no weakest module inside the measured scope. `formatRupiah.ts` and `getcategory.ts` have the **lowest branch complexity** (0 branches), not the lowest coverage.

## 5. Uncovered statements and branches

Within the selected scope: **none** after the final test run.

Notable branch tests added specifically to close gaps:

| Location | Branch | Test |
| --- | --- | --- |
| `create-topup/route.ts:22` | `body ?? {}` nullish path | JSON body `null` |
| `create-topup/route.ts:66-67` | non-array `product.amount` / `product.price` | product with `amount: null, price: null` |
| `create-topup/route.ts:127` | thrown value not an `Error` | auth rejects with a string |
| `useNewsOperations.ts:25` | `data || []` empty fallback | fetch succeeds with `data: null` |
| `upload-proof/route.ts:60-61` | decoded buffer length guards after `File.size` check | `File.prototype.arrayBuffer` spy returning 0 bytes / > 5 MB |
| `upload-proof/route.ts:114` | thrown value not an `Error` | `formData()` rejects with a string |

The `upload-proof` buffer-length guards are defensive: a normal `File` cannot have `size > 0` while decoding to 0 bytes. They were exercised with a controlled prototype spy to prove the guards execute and return `400`; they remain worth keeping as defence in depth.

## 6. Modules not covered and why

| Module | Reason |
| --- | --- |
| `useProductForm.ts` | Calls `URL.createObjectURL`, `alert`, and Supabase Storage upload; higher DOM/browser setup cost. Planned follow-up. |
| `useDashboardStats.ts` | Aggregation overlaps logic already covered by `dashboardStats.ts` and `useTransaction.ts`; planned follow-up. |
| `useModals.ts`, `useMobileSideBar.ts`, `useAlert.ts`, `LayoutSetting.tsx` | UI state only, no meaningful business rules. |
| `app/lib/exportExcel.ts` | `xlsx` is not declared in `package.json`; function performs real file writes. |
| `app/lib/user.ts`, `app/lib/supabase.ts`, `app/utils/client.ts`, `app/utils/server.ts` | Framework/Supabase glue with environment-dependent module side effects. |
| Presentational components (`src/components`, dashboard/home UI) | Rendering-only; behavior is exercised through the hooks/utilities above. |

**Consequence:** if global project coverage were reported, these files would count as 0% and drag the overall number down. This report never presents the 100% figure as whole-application coverage.

## 7. Pre-existing issues encountered (not introduced by this workflow)

These were verified before/while implementing tests and are **not** hidden:

1. **Build/type check failure — missing `xlsx` dependency**
   - `src/app/lib/exportExcel.ts` imports `xlsx`, but `xlsx` is absent from `package.json` / `package-lock.json`.
   - `npx tsc --noEmit` and `npm run build` fail with `TS2307: Cannot find module 'xlsx'`.
   - The module is not imported by any `.tsx` page, so it does not affect runtime pages, but `tsconfig` includes it in type checking.
   - Fixing this is outside the testing scope; options are to add the `xlsx` dependency or remove/relocate the unused helper.

2. **ESLint cannot load its config**
   - `npm run lint` fails with `TypeError: Converting circular structure to JSON` inside `@eslint/eslintrc` `FlatCompat`.
   - Cause: the repository already uses `eslint@^10` with `eslint-config-next@16.1.6` through `FlatCompat` (`eslint.config.mjs`). This is a pre-existing configuration incompatibility, not a test failure.
   - Suggested fix (separate change): use the flat config exported by `eslint-config-next` or align the ESLint major version. Rule 15 of this workflow says preserve existing config, so it was not changed here.

3. **Vitest config loader warning (non-fatal)**
   - Vite warns that `vitest.config.ts` uses ESM syntax while loaded as CommonJS because `package.json` has no `"type": "module"`.
   - Tests and coverage still run correctly. Renaming to `vitest.config.mts` would silence the warning but was left as `vitest.config.ts` to match the requested filename.

## 8. Minimal source change made

`src/app/utils/greetingTime.ts` was changed only to make time deterministic:

- Before: `hour` computed once at module scope.
- After: `greetingTime(now: Date = new Date())` computes `hour` inside the function.
- Existing zero-argument calls (`dashboard/page.tsx`) keep working.
- The `today` export is unchanged.
- Greeting strings and thresholds are unchanged (`< 12`, `< 18`, else).

No other production source file was modified.

## 9. Recommended improvements

1. Add tests for `useDashboardStats` (top-3 game aggregation, revenue, filter branches).
2. Add tests for `useProductForm` using jsdom + mocked `URL.createObjectURL`, `alert`, and Supabase storage.
3. Resolve the missing `xlsx` dependency so `npm run build` and `tsc` pass.
4. Repair the ESLint 10 / `eslint-config-next` configuration so lint can run; then re-verify the new test files.
5. Expand the Vitest coverage `include` list incrementally as more modules are tested.
6. Keep the SonarQube LCOV path wired (`coverage/lcov.info`) and make sure CI-based analysis is used; see `docs/whitebox/sonarqube-integration.md`.
