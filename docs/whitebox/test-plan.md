# Phase 2 — Test Plan (White Box Testing)

Project: **Starshop**

Scope: the ten modules selected in `module-audit.md`. This plan covers statement, branch, function, and line coverage targets for those modules only. It is **not** a claim of full-application coverage.

## 1. Test environment

| Item | Choice |
| --- | --- |
| Runner | Vitest (`vitest`) |
| Coverage provider | `@vitest/coverage-v8` |
| Default environment | `node` |
| DOM environment | `jsdom` per-file directive for hook tests |
| React utilities | `@testing-library/react` (`renderHook`, `act`, `waitFor`) |
| Reports | `text`, `html`, `lcov` |

## 2. Module A — `formatRupiah.ts`

Function: `formatRupiah(val: any): string`

Objective: verify the actual `Intl` Rupiah output for supported inputs and document coercion behavior for odd inputs.

| ID | Scenario | Input | Expected output | Path |
| --- | --- | --- | --- | --- |
| FR-01 | Normal amount | `1234567` | `Rp\u00A01.234.567` | single statement |
| FR-02 | Zero | `0` | `Rp\u00A00` | single statement |
| FR-03 | Negative | `-5000` | `-Rp\u00A05.000` | single statement |
| FR-04 | Numeric string | `"250000"` | `Rp\u00A0250.000` | `Number()` coercion |
| FR-05 | Decimal | `12.6` | `Rp\u00A012,6` | `Number()` + locale |
| FR-06 | Non-numeric string | `"abc"` | `RpNaN` | `Number()` → `NaN` |
| FR-07 | `null` / `undefined` | `null`, `undefined` | `Rp\u00A00`, `RpNaN` | coercion |
| FR-08 | Large value | `1000000000` | formatted with grouping | single statement |

Branches: none. Statement/line/function coverage expected 100%.

## 3. Module B — `greetingTime.ts`

Functions: `greetingTime(now?: Date)`, `today`

Planned minimal refactor (backward compatible): move `hour` resolution inside the function and accept an optional `Date`. Zero-argument callers keep working.

Objective: deterministically exercise all three greeting branches and both boundary comparisons.

| ID | Scenario | Input date | Expected greeting | Branch |
| --- | --- | --- | --- | --- |
| GT-01 | Midnight | `2026-01-01 00:00` | Good Morning | `hour < 12` true |
| GT-02 | Morning boundary | `11:59` | Good Morning | `hour < 12` true |
| GT-03 | Noon boundary | `12:00` | Good Afternoon | `< 12` false, `< 18` true |
| GT-04 | Afternoon boundary | `17:59` | Good Afternoon | `< 12` false, `< 18` true |
| GT-05 | Evening boundary | `18:00` | Good Evening | both false |
| GT-06 | Late night | `23:59` | Good Evening | both false |
| GT-07 | No argument | omit | one of the three greetings | default `new Date()` |
| GT-08 | `today` export | import module | non-empty locale string | module init |

Branches: all three outcomes covered. Statement/line/function 100% for the greeting logic.

## 4. Module C — `getcategory.ts`

Function: `getCategories(products: Product[]): string[]`

Objective: verify "All" is always first, duplicates collapse, and first-seen order is preserved.

| ID | Scenario | Input | Expected |
| --- | --- | --- | --- |
| GC-01 | Empty list | `[]` | `["All"]` |
| GC-02 | Single product | 1 product `Games` | `["All", "Games"]` |
| GC-03 | Multiple distinct | `Games, Voucher, E-Money` | `["All", "Games", "Voucher", "E-Money"]` |
| GC-04 | Duplicates | `Games, Games, Voucher` | `["All", "Games", "Voucher"]` |
| GC-05 | Order preservation | `Voucher, Games, Voucher` | `["All", "Voucher", "Games"]` |
| GC-06 | Product type compatibility | full `Product` objects | no access to unrelated fields |

Branches: none. Statement/line/function 100%.

## 5. Module D — `dashboardStats.ts`

Function: `getStatsList(config): StatItem[]`

Objective: validate the four stat cards, both success-rate branches, revenue formatting delegation, and static metadata.

| ID | Scenario | Input highlights | Expected |
| --- | --- | --- | --- |
| DS-01 | Normal transactions | `transactionsCount: 4`, `successCount: 3` | 4 cards, success rate `75.0%`, index order revenue/pending/success/products |
| DS-02 | Zero transactions | `transactionsCount: 0`, `successCount: 0` | success rate `0%` (number branch), no division |
| DS-03 | Zero successes | count 5, success 0 | success rate `0.0%` |
| DS-04 | All successes | count 2, success 2 | `100.0%` |
| DS-05 | Revenue formatting | stub formatter | formatter called with `totalRevenue`, value equals return |
| DS-06 | Pending display | `pendingCount: 7` | value `"7 Orders"` |
| DS-07 | Product count | `productCount: 12` | value `"12 Product Items"` |
| DS-08 | Metadata | any input | icons are `CreditCard`, `Clock`, `CheckCircle`, `Gamepad2`; colors blue/yellow/green/purple; revenue `isRestricted === false` |
| DS-09 | Role passthrough | `userRole: "admin"` | no crash, same four cards |

Branches: `transactionsCount > 0` true (DS-01/03/04) and false (DS-02). Statement/line/function 100%.

## 6. Module E — `useProductFilter.ts`

Hook: `useProductFilters(initialProducts)`

Objective: exercise search, category filtering, combined filters, and reset behavior.

| ID | Scenario | Action | Expected |
| --- | --- | --- | --- |
| PF-01 | Initial state | render | all products, `searchTerm === ""`, `activeCategory === "All"` |
| PF-02 | Case-insensitive search | `setSearchTerm("val")` | only names containing `val` (any case) |
| PF-03 | Search no match | `setSearchTerm("zzz")` | `[]` |
| PF-04 | Category filter | `setActiveCategory("Voucher")` | only Voucher products |
| PF-05 | Combined search + category | both setters | intersection only |
| PF-06 | Back to All | set category `"All"` | category no longer restricts |
| PF-07 | Empty initial list | `[]` | `[]` |

Branches: search true/false, category `"All"` true/false, combined `&&` both sides. Function/line coverage 100%.

## 7. Module F — `useProductOperations.ts`

Hook: `useProductOperations(initialProducts, showAlert, closeAlert)`

Objective: exercise delete/update/create success and failure paths, including foreign-key protection.

Mocks: `@/app/utils/client` (Supabase builder), `next/navigation` (`useRouter`), alert callbacks.

| ID | Scenario | Mock setup | Expected |
| --- | --- | --- | --- |
| PO-01 | Delete success | delete → `{error: null}` | product removed, `router.refresh` called, `closeAlert` then success alert after timer, returns to not-saving |
| PO-02 | Delete FK error | delete → `{error: {code: "23503"}}` | product retained, error alert "Cannot Delete" |
| PO-03 | Delete generic error | delete → `{error: {message: "boom"}}` | error alert "Delete Failed" with message |
| PO-04 | Update success | update→eq→select → `{data: [row], error: null}` | matching product replaced, success alert, returns `true` |
| PO-05 | Update not found | select → `{data: [], error: null}` | throws, error alert, returns `false` |
| PO-06 | Update error | select → `{data: null, error: {message}}` | error alert, returns `false` |
| PO-07 | Create success | insert→select→single row; then update href | product appended, `href` set to `/Topup/<id>`, success alert, returns `true` |
| PO-08 | Create no id | inserted row without `idProduct` | product appended as returned, success alert |
| PO-09 | Create error | insert error | error alert, returns `false` |

Branches: delete success/error, `code === '23503'`, update `!data || length === 0`, create `data?.idProduct`, create success/error. Function/line coverage 100% for this hook.

## 8. Module G — `useNewsOperations.ts`

Hook: `useNewsOperations(showAlert, closeAlert)`

Objective: exercise initial fetch, create vs update, fetch failure, delete success/failure.

Mocks: Supabase builder and alert callbacks.

| ID | Scenario | Mock setup | Expected |
| --- | --- | --- | --- |
| NO-01 | Initial load success | select→order → `{data: [news], error: null}` | list populated, loading false |
| NO-02 | Initial load error | `{data: null, error: {message}}` | list stays `[]`, loading false, error logged |
| NO-03 | Create success | insert → `{error: null}`, refetch success | `fetchNews` called, success alert "News created successfully.", returns `true` |
| NO-04 | Update success | update→eq → `{error: null}`, refetch | success alert "News updated successfully.", returns `true` |
| NO-05 | Save failure | insert → `{error: {message}}` | error alert, returns `false` |
| NO-06 | Delete success | delete→eq → `{error: null}` | item removed, `closeAlert` then success alert after timer |
| NO-07 | Delete failure | delete→eq → `{error: {message}}` | item retained, `closeAlert` then error alert after timer |

Branches: fetch error/else, `editingId` true/false, save error/catch, delete success/catch. Function/line coverage 100% for this hook.

## 9. Module H — `useTransaction.ts`

Hook: `useTransactions(activeTab)`

Objective: verify initial fetch, "All" bypass, case-insensitive status filtering, and error handling.

Mocks: Supabase builder.

| ID | Scenario | Mock setup | Expected |
| --- | --- | --- | --- |
| UT-01 | All tab | 3 rows, tab `"All"` | all 3 returned, loading false |
| UT-02 | Filter tab | rows `success`, `pending`, `FAILED`; tab `"success"` | only success row |
| UT-03 | Case-insensitive tab | tab `"Pending"` | pending row |
| UT-04 | Empty table | `data: null` | `[]`, loading false |
| UT-05 | Query error | `{data: null, error}` | `[]`, loading false, error logged |
| UT-06 | Tab change refetch | rerender with new tab | fetch called again with filtered result |

Branches: `activeTab !== "All"` true/false, `error` true/false, `data || []`. Function/line coverage 100% for this hook.

## 10. Module I — `create-topup/route.ts`

Function: `POST(request: NextRequest)`

Objective: verify authentication, every validation guard, server-side price resolution, payment-method existence, proof URL restriction, insert failure, and catch-all.

Mocks: `@/app/utils/server` (`auth.getUser`), `@supabase/supabase-js` (`createClient` → chainable admin builder). Env vars set to dummy values (never real secrets).

| ID | Scenario | Setup | Expected |
| --- | --- | --- | --- |
| CT-01 | Unauthorized (auth error) | `authError` set | `401 {error:"Unauthorized"}` |
| CT-02 | Unauthorized (no user) | no error, `user: null` | `401` |
| CT-03 | Invalid product id | `idProduct: "abc"` | `400 Invalid product` |
| CT-04 | Non-positive product id | `idProduct: 0` | `400 Invalid product` |
| CT-05 | Empty game id | `idGame: "   "` | `400 Invalid game ID` |
| CT-06 | Game id too long | 101 chars | `400 Invalid game ID` |
| CT-07 | Non-string game id | `idGame: 123` | `400 Invalid game ID` |
| CT-08 | Invalid amount | `amount: "abc"` | `400 Invalid amount` |
| CT-09 | Empty payment method | `paymentMethod: ""` | `400 Invalid payment method` |
| CT-10 | Payment method too long | 101 chars | `400 Invalid payment method` |
| CT-11 | Missing env | delete env vars | `500 Server configuration error` |
| CT-12 | Product not found | product `{data: null, error}` | `400 Product not found` |
| CT-13 | Amount not in product | `amount: 999` | `400 Invalid topup amount for this product` |
| CT-14 | Invalid server price | price `NaN` or `< 0` | `400 Invalid product price` |
| CT-15 | Unknown payment method | method `{data: null}` | `400 Invalid payment method` |
| CT-16 | Invalid proof URL | URL not under bucket prefix | `400 Invalid payment proof URL` |
| CT-17 | Non-string proof URL | `paymentProofUrl: 123` | `400 Invalid payment proof URL` |
| CT-18 | Success without proof | valid body, proof omitted | `200 {success:true,idTopup}` |
| CT-19 | Success with proof | valid bucket URL | `200`, inserted row has URL |
| CT-20 | DB insert failure | insert `{error}` | `500 Failed to create topup record` |
| CT-21 | Unexpected error | `request.json()` throws / auth throws | `500 Failed to create topup` |

Branches: every guard's true/false pair, plus env, product/amount/price, method, proof, insert, catch. Expected function/line coverage 100%.

## 11. Module J — `upload-proof/route.ts`

Function: `POST(request: NextRequest)`; helpers `startsWith`, `detectImageType`.

Objective: verify authentication, file presence/size, magic-byte detection for all four formats, invalid content, env guard, storage error, and catch-all.

Mocks: same auth and admin-storage pattern as `create-topup`.

| ID | Scenario | Setup | Expected |
| --- | --- | --- | --- |
| UP-01 | Unauthorized | auth error / no user | `401` |
| UP-02 | Missing file | form without `file` | `400 No file provided` |
| UP-03 | Empty file | `File` with 0 bytes | `400 File size must be between 1 byte and 5MB` |
| UP-04 | Oversized file | `File` > 5 MB | `400` same size error |
| UP-05 | JPG signature | `FF D8 FF` | upload called with `image/jpeg`, `.jpg` |
| UP-06 | PNG signature | `89 50 4E 47 0D 0A 1A 0A` | `image/png`, `.png` |
| UP-07 | GIF signature | `47 49 46 38` | `image/gif`, `.gif` |
| UP-08 | WEBP signature | `RIFF....WEBP` | `image/webp`, `.webp` |
| UP-09 | RIFF but not WEBP | `RIFF` + other at offset 8 | `400` invalid image |
| UP-10 | Unknown bytes | e.g. `00 01 02 03` | `400` invalid image |
| UP-11 | Buffer too short for signature | 2-byte file | `400` invalid image (`startsWith` length guard) |
| UP-12 | Missing env | delete env vars after valid image | `500 Server configuration error` |
| UP-13 | Storage upload error | upload `{error}` | `500 Upload failed` |
| UP-14 | Success | upload ok, public URL | `200 {url,path}` with `payment-proofs/<uid>/<uuid>.<ext>` |
| UP-15 | Unexpected error | `formData()` throws | `500 Failed to upload file` |

Branches: all auth/file/size/signature/env/upload/catch branches. Expected function/line coverage near 100%; the second buffer-size check after `File.size` is defensive and may be unreachable with a real `File` — documented if uncovered.

## 12. Traceability

| Coverage type | Where demonstrated |
| --- | --- |
| Statement | Utility, hook, and API tests assert observable results for each executed statement |
| Branch | `greetingTime`, `dashboardStats`, filter/operations hooks, both API routes |
| Function | Every selected exported function is invoked at least once |
| Line | Enforced by V8 coverage over the scoped include list |

## 13. Out of scope for this plan

The following are intentionally excluded and documented; they are not silently omitted:

- `useProductForm` (browser/alert/storage heavy)
- `useDashboardStats` (overlaps dashboard logic; optional follow-up)
- `exportExcel` (missing `xlsx` dependency declaration, filesystem writes)
- Supabase/Next framework glue (`client.ts`, `server.ts`, `lib/*`)
- Presentational components and UI-only hooks
