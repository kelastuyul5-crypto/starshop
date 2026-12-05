# Phase 1 — Repository Audit (White Box Testing)

Project: **Starshop** (`starshop-topup-store`)

Audit date: 2026-12-05

## 1. Repository configuration observed

| Item | Finding |
| --- | --- |
| Framework | Next.js `^16.5.0` (App Router, Turbopack) |
| React | `^19.2.4` |
| TypeScript | `^5`, `strict: true`, alias `@/* -> ./src/*` |
| Package manager | npm (`package-lock.json` present) |
| Existing unit test framework | **None** (no Jest/Vitest config or test files) |
| Existing coverage config | **None** |
| Existing SonarQube config | **None found** (no `sonar-project.properties`, no `sonar.*`) |
| Existing GitHub Actions | **None found** (no `.github/` directory; directory is not a git repo) |
| ESLint | `eslint.config.mjs`, `next/core-web-vitals` + `next/typescript` |
| Build | `next build --turbopack` |
| Env | `.env.local` exists and is git-ignored. Values were **not** read or exported. |

No production source code was modified during the audit.

## 2. Source areas inspected

- `src/app/utils/` — formatting, category derivation, dashboard stats, Supabase clients, alert config
- `src/app/lib/` — Excel export, user role lookup, Supabase singleton
- `src/hooks/` — product filter/form/operations, transactions, news, dashboard stats, modals, sidebar, alert
- `src/app/api/` — `create-topup`, `upload-proof`
- `src/datatypes/` — `Product`, `TopupData`, `NewsItem`, `PaymentMethodDetail`
- `src/components/` — presentational modals only (no isolated business rules worth unit testing)
- `src/constant/` — static constants

## 3. Module audit

### 3.1 `src/app/utils/formatRupiah.ts`

| Field | Detail |
| --- | --- |
| Function | `formatRupiah(val: any): string` |
| Description | Formats a value as Indonesian Rupiah using `Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 })`. Internally calls `Number(val)`. |
| Dependencies | Native `Intl` only |
| Conditional branches | None |
| Testability | **High** — pure function, no I/O |
| Testing priority | **High** (used in 10+ UI locations) |
| Notes | `Number(null)` → `0`; `Number("abc")`/`Number(undefined)` → `NaN`; output uses `Rp\u00A0` (non-breaking space). |

### 3.2 `src/app/utils/greetingTime.ts`

| Field | Detail |
| --- | --- |
| Functions | `greetingTime(): string`, exported constant `today: string` |
| Description | Returns "Good Morning" / "Good Afternoon" / "Good Evening" based on the current hour; `today` is a formatted locale date. |
| Dependencies | Native `Date` |
| Conditional branches | 3-way `if / else if / else` on `hour < 12` and `hour < 18` |
| Testability | **Medium as-is** — `hour` is computed once at module load, so tests cannot control it without module-reset hacks |
| Testing priority | **High** (branch logic + displayed on dashboard) |
| Planned change | Minimal, backward-compatible refactor: `greetingTime(now: Date = new Date())`; keep `today` export unchanged. Existing zero-argument call sites remain valid. |

### 3.3 `src/app/utils/getcategory.ts`

| Field | Detail |
| --- | --- |
| Function | `getCategories(products: Product[]): string[]` |
| Description | Returns `["All", ...unique categories]` preserving first-seen order via `Set`. |
| Dependencies | `@/datatypes/productsType` (type only) |
| Conditional branches | None |
| Testability | **High** — pure function |
| Testing priority | **High** (drives catalog filtering) |

### 3.4 `src/app/utils/dashboardStats.ts`

| Field | Detail |
| --- | --- |
| Function | `getStatsList(config): StatItem[]` |
| Description | Builds the four dashboard stat cards (revenue, pending, success, products). |
| Dependencies | `lucide-react` icons (`CreditCard`, `Clock`, `CheckCircle`, `Gamepad2`); injected `formatRupiah` callback |
| Conditional branches | 1 ternary: `transactionsCount > 0` (success rate) vs `0`; plus implicit `isRestricted: false` |
| Testability | **High** — deterministic, dependency-injected formatter |
| Testing priority | **High** (calculation + formatting + card metadata) |

### 3.5 `src/app/utils/client.ts` and `src/app/utils/server.ts`

| Field | Detail |
| --- | --- |
| Functions | `createClient()` (browser / server Supabase) |
| Description | Thin wrappers around `@supabase/ssr`; `server.ts` also reads `next/headers` cookies. |
| Dependencies | Supabase, Next headers |
| Conditional branches | None of business value |
| Testability | Low value to unit test (framework glue) |
| Testing priority | **Low** — mocked indirectly by hook/API tests |

### 3.6 `src/app/utils/alertconfig.tsx`

| Field | Detail |
| --- | --- |
| Description | Static alert/toast configuration (UI). |
| Business logic | None |
| Testing priority | **Low** |

### 3.7 `src/hooks/useProductFilter.ts`

| Field | Detail |
| --- | --- |
| Function | `useProductFilters(initialProducts)` |
| Description | Manages `searchTerm` and `activeCategory`, derives filtered list with case-insensitive name search and category match. |
| Dependencies | React `useState`, `useMemo`; `Product` type |
| Conditional branches | `activeCategory === "All"`; `matchesSearch && matchesCategory` |
| Testability | **High** with `@testing-library/react` + jsdom (no external services) |
| Testing priority | **High** |

### 3.8 `src/hooks/useProductOperations.ts`

| Field | Detail |
| --- | --- |
| Function | `useProductOperations(initialProducts, showAlert, closeAlert)` |
| Description | Delete/update/create products via Supabase, sync local state, navigate refresh. |
| Dependencies | `@/app/utils/client`, `next/navigation` (`useRouter`), alert callbacks |
| Conditional branches | delete success/error, `error.code === '23503'`, update `data.length`, create `data?.idProduct`, create success/error |
| Testability | **High** with mocked Supabase client and router |
| Testing priority | **High** |

### 3.9 `src/hooks/useNewsOperations.ts`

| Field | Detail |
| --- | --- |
| Function | `useNewsOperations(showAlert, closeAlert)` |
| Description | Fetch news on mount, create/update via Supabase, delete. |
| Dependencies | Supabase client, alert callbacks |
| Conditional branches | fetch error/success, `editingId` (update vs create), save error, delete success/error |
| Testability | **High** with mocked Supabase client |
| Testing priority | **High** |

### 3.10 `src/hooks/useTransaction.ts`

| Field | Detail |
| --- | --- |
| Function | `useTransactions(activeTab)` |
| Description | Fetches all topups ordered by `created_at`, filters by tab status (case-insensitive) when tab is not "All". |
| Dependencies | Supabase client, `TopupData` type |
| Conditional branches | `activeTab !== "All"`; query error path |
| Testability | **High** with mocked Supabase client |
| Testing priority | **High** |

### 3.11 `src/hooks/useProductForm.ts`

| Field | Detail |
| --- | --- |
| Function | `useProductForm(onSaveSuccess?)` |
| Description | Multi-field product form, icon/side image upload, dynamic variant items, Supabase storage upload, payload assembly. |
| Dependencies | Supabase storage, `URL.createObjectURL`, `alert`, `Date.now`, `producticon` constant |
| Conditional branches | icon required, valid items, side-file optional, upload errors, `product.amount && product.price` |
| Testability | Medium — many browser APIs and `alert`; possible but more setup |
| Testing priority | **Medium** (deferred in this iteration; documented in coverage analysis) |

### 3.12 `src/hooks/useDashboardStats.ts`

| Field | Detail |
| --- | --- |
| Function | `useDashboardStats()` |
| Description | Loads up to 100 topups and product count; computes revenue, pending/success counts, top 3 games by sales. |
| Dependencies | Supabase client |
| Conditional branches | topup error, product error, `topupData` present, `prodCount !== null`, per-transaction `success` and `!gameSales[...]` |
| Testability | **High** with mocked Supabase client |
| Testing priority | **Medium** (overlaps logic already exercised through `dashboardStats` + dashboard page) |

### 3.13 `src/hooks/useModals.ts`, `src/hooks/useMobileSideBar.ts`, `src/hooks/useAlert.ts`, `src/hooks/LayoutSetting.tsx`

| Field | Detail |
| --- | --- |
| Description | UI open/close state and layout preferences. |
| Business logic | Trivial or purely presentational |
| Testing priority | **Low** |

### 3.14 `src/app/api/create-topup/route.ts`

| Field | Detail |
| --- | --- |
| Function | `POST(request: NextRequest)` |
| Description | Authenticates caller, validates body, resolves product price server-side, validates payment method and proof URL prefix, inserts pending topup. |
| Dependencies | `next/server`, `@supabase/supabase-js` (service role), `@/app/utils/server` (auth), env vars |
| Conditional branches | auth failure; product id integer/positive; game id string/length; amount finite; payment method string/length; missing env; product lookup error; amount not found; invalid server price; method lookup error; proof URL optional/prefix/type; insert error; catch-all |
| Testability | **High** with mocked Supabase and auth |
| Testing priority | **High** (security and validation surface) |

### 3.15 `src/app/api/upload-proof/route.ts`

| Field | Detail |
| --- | --- |
| Function | `POST(request: NextRequest)`; internal `startsWith`, `detectImageType` |
| Description | Authenticates caller, validates uploaded image by magic bytes (JPG/PNG/GIF/WEBP), size limit 5 MB, uploads to Supabase storage, returns public URL. |
| Dependencies | `next/server`, `@supabase/supabase-js`, `crypto.randomUUID`, `@/app/utils/server`, env vars |
| Conditional branches | auth failure; missing file; size 0/too large; buffer length; 4 image signatures; invalid type; missing env; upload error; catch-all |
| Testability | **High** with mocked Supabase and auth; `File`/`FormData` available in Node 22 |
| Testing priority | **High** (file validation + storage) |

### 3.16 `src/app/lib/exportExcel.ts`

| Field | Detail |
| --- | --- |
| Function | `exportExcel(data, fileName, sheetName?, collWidht?)` |
| Description | Builds an XLSX workbook and writes it to disk. |
| Dependencies | `xlsx` (not declared in `package.json` dependencies), browser/filesystem write |
| Conditional branches | `collWidht.length > 0` |
| Testability | Medium — `xlsx` import is currently unresolved in `package.json`; writing files in a unit test is undesirable |
| Testing priority | **Low** (documented as untested dependency risk) |

### 3.17 `src/app/lib/user.ts`, `src/app/lib/supabase.ts`

| Field | Detail |
| --- | --- |
| Functions | `getUserRole(userId)`, module-level `supabase` client |
| Description | Thin Supabase wrappers; `supabase.ts` throws at import time when env is missing. |
| Testability | Low value; env-dependent import |
| Testing priority | **Low** |

### 3.18 `src/components/` and presentational dashboard components

These are mostly JSX/visual layers. They are **not** selected for isolated unit tests in this workflow because they contain no independent business rules beyond rendering props. Behavior that matters (filtering, stats calculation, transactions) is exercised through hooks/utilities.

## 4. Selected test objects

Selected for this iteration:

1. `src/app/utils/formatRupiah.ts`
2. `src/app/utils/greetingTime.ts` (with minimal optional-`Date` refactor)
3. `src/app/utils/getcategory.ts`
4. `src/app/utils/dashboardStats.ts`
5. `src/hooks/useProductFilter.ts`
6. `src/hooks/useProductOperations.ts`
7. `src/hooks/useNewsOperations.ts`
8. `src/hooks/useTransaction.ts`
9. `src/app/api/create-topup/route.ts`
10. `src/app/api/upload-proof/route.ts`

Deferred (documented, not silently dropped):

- `useProductForm` — browser `URL.createObjectURL`, `alert`, storage upload; higher setup cost.
- `useDashboardStats` — overlaps existing utility/hook coverage; can be added later.
- `exportExcel` — missing `xlsx` dependency declaration and real file I/O.
- `lib/user.ts`, `lib/supabase.ts`, `utils/client.ts`, `utils/server.ts` — framework glue.
- UI-only hooks/components.

## 5. Testability summary

| Category | Modules | Approach |
| --- | --- | --- |
| Pure functions | `formatRupiah`, `getcategory`, `dashboardStats`, `greetingTime` | Vitest `node` environment |
| React hooks | `useProductFilter`, `useProductOperations`, `useNewsOperations`, `useTransaction` | Vitest `jsdom` + `@testing-library/react` |
| API routes | `create-topup`, `upload-proof` | Vitest `node` + mocked Supabase/auth modules |
| Supabase/browser-dependent | `useProductForm`, client/server wrappers | Deferred or covered indirectly |
