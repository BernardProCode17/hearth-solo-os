# Hearth — Solo OS v1.0 RC — Production Readiness Audit

- **Audit date:** 2026-12-18
- **Baseline:** `0d9c731` (`[C10] fix Android notification channel null error and Expo Go guard`)
- **Scope:** read-only production-readiness audit across secrets/Git hygiene, TypeScript/build/dependencies, Supabase schema/RLS/Storage, cross-screen logic, and error handling/performance. High findings were fixed in the follow-up `[AUDIT]` commit; Medium #1, #2, #5, #6 were fixed in `[AUDIT] fix medium items #1, #2, #5, #6`, and remaining Medium/Low items are recorded for approval.
- **Limitations:** no live Supabase project/session, Android/iOS device, or emulator was available in this environment. Live RLS, Storage uploads, notification delivery, and native runtime behavior remain manual-QA items (see `STATE.md`).

## Verification commands

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (after High fixes and Medium #1/#2/#5/#6 fixes) |
| `npx expo-doctor` | **PASS** — 20/20 checks passed |
| Secret / hardcoded credential scan (`git grep` across tracked files) | **PASS** — no hardcoded URLs/keys/tokens |
| `.env` ignore + Git history check | **PASS** — `.env` ignored, never tracked; history contains only `.env.example` |
| `console.log/warn/error/debug` scan in `app/`, `src/` | **PASS** — none |
| Unreferenced `src/` file scan | **PASS** — none |
| `validateVaultFile` node check (PDF allow, HTML reject, >20 MB reject, null MIME fallback) | **PASS** |

---

## Critical
**None.** No critical security, credential-exposure, data-leak, or build-breaking issues were found.

---

## High (Fixed in this audit)

### H1 — Vault uploads skipped MIME/size validation before upload — **FIXED**
- **Checklist area:** Supabase Security & Storage.
- **Evidence (pre-fix):**
  - `src/lib/vaultStorage.ts:25-59` buffered the entire file via `fetch(uri).arrayBuffer()` and checked only non-empty bytes; no 20 MB check and any MIME type was accepted as `contentType`.
  - `src/components/quick-create/SupplyDocumentQuickForm.tsx:70-89` picked files with `type: "*/*"` without validation.
  - `supabase/migrations/004_vault_storage.sql:9-10` sets the 20 MB server limit but no MIME allowlist for `vault` (contrast `005_avatars_storage.sql:10-17`, which sets both size and MIME limits).
  - Avatar uploads already validated MIME/size correctly (`src/lib/profileRules.ts:104-117`, `src/lib/profile.ts:54-70`).
- **Fix applied:**
  - Added pure `VAULT_MAX_BYTES` (20 MB), `normalizeVaultMimeType`, and `validateVaultFile` (allowlist of PDF/images/text/Office/ZIP/octet-stream; rejects HTML/SVG/JS/executable and empty/oversized files) in `src/lib/vaultRules.ts:174-226`.
  - `uploadVaultFile` now validates MIME/size **before** reading the URI (`src/lib/vaultStorage.ts:34-40`), rejects actual bytes over 20 MB after reading (`vaultStorage.ts:50-55`), uploads with the normalized MIME (`vaultStorage.ts:57-63`), and stores the real byte length as `size_bytes` (`vaultStorage.ts:65-69`).
  - `SupplyDocumentQuickForm.handlePickFile` validates the picked asset before accepting it and clears stale errors (`src/components/quick-create/SupplyDocumentQuickForm.tsx:80-95`).
- **Verification:** `npx tsc --noEmit` passed; node check confirmed `application/pdf` accepted, `text/html` rejected, >20 MB rejected, missing MIME normalized to `application/octet-stream`.
- **Residual note:** the server-side `vault` bucket MIME allowlist is now added by Medium #6 (`supabase/migrations/006_vault_mime_allowlist.sql`); apply it to live Supabase during QA.

### H2 — Onboarding gate query error fell through to protected tabs — **FIXED**
- **Checklist area:** Logic / Auth & Onboarding redirects.
- **Evidence (pre-fix):**
  - `app/(tabs)/_layout.tsx:38-53` handled `loading`, `incomplete`, and `signed-out` but not `status === "error"`. On a `home_profile` fetch failure (e.g. transient network error during token refresh), tabs rendered with all data contexts `ready = false`, showing empty screens with no retry path instead of the documented retry state (`src/context/OnboardingContext.tsx:43-91`, `app/index.tsx:20-44`).
- **Fix applied:**
  - `app/(tabs)/_layout.tsx` now destructures `errorMessage` + `refresh` (`line 40`) and renders an `EmptyState` retry screen when `status === "error"` (`lines 46-63`) before the `incomplete` / `signed-out` redirects (`lines 63-71`).
- **Verification:** `npx tsc --noEmit` passed. Redirect order remains: loading → error retry → incomplete → `/onboarding` → signed-out (non-dev) → `/sign-in` → tabs.

---

## Medium (Items #1, #2, #5, #6 resolved; #3, #4, #7 open — awaiting approval)

1. **Cloud Sync can report success when one or more refreshes failed. — RESOLVED**
   - Evidence: `src/components/settings/SettingsCloudSyncCard.tsx:38-49` awaited `Promise.all([...context.refresh()])`, but each context `refresh()` caught errors and resolved, so “Synced just now.” always showed; `OnboardingContext` was not refreshed.
   - **Resolution:** All data context `refresh()` functions now return `Promise<boolean>` (true/false): `TasksContext.tsx:36,99-113`; `BudgetContext.tsx:46,123-141`; `CalendarDataContext.tsx:33,93-107`; `NotesContext.tsx:31,87-100`; `ConsumablesContext.tsx:34,99-112`; `DocumentsContext.tsx:46,109-122`; `SafetyContext.tsx:39,103-122`. `OnboardingContext.refresh` is now an async boolean refresh (`OnboardingContext.tsx:29,93-106`). `SettingsCloudSyncCard.tsx:21,39-57` refreshes onboarding + all seven data contexts and shows “Synced just now.” only when `results.every(...)` is true, otherwise “Some data could not be refreshed.” (same message in catch).

2. **Duplicate table fetches on auth token refresh. — RESOLVED**
   - Evidence: loader effects depended on the `user` object identity instead of `user?.id`/ready state.
   - **Resolution:** Loader effects now depend on `ready` + `user?.id` (`TasksContext.tsx:97`, `BudgetContext.tsx:121`, `CalendarDataContext.tsx:91`, `NotesContext.tsx:85`, `ConsumablesContext.tsx:97`, `DocumentsContext.tsx:107`, `SafetyContext.tsx:101`) and refresh callbacks also key on `user?.id` + `onboardingStatus` (`TasksContext.tsx:113`, `BudgetContext.tsx:141`, `CalendarDataContext.tsx:107`, `NotesContext.tsx:100`, `ConsumablesContext.tsx:112`, `DocumentsContext.tsx:122`, `SafetyContext.tsx:122`). `OnboardingContext` derives `userId` and keys its loader on `[initializing, userId]` (`OnboardingContext.tsx:48,91`). Auth token refresh creates a new user object with the same id, so tables no longer refetch.

3. **Bill-payment compensation ignores the revert failure.**
   - `src/lib/bills.ts:175-196`: if the linked expense insert fails, the revert `.update({ is_paid: false, last_paid_at: null })` at lines 190-195 is not checked; a failed revert leaves the bill `is_paid = true` with no expense row.
   - Suggested fix: inspect the revert result and surface a combined error/log when compensation fails.

4. **Multi-step writes can partially succeed without rollback.**
   - `src/lib/safety.ts:60-95`: `emergency_card` upsert succeeds before the `profiles` default-contact upsert; if the second fails, the card is saved but profile sync is not (error is shown; retry works).
   - `src/context/DocumentsContext.tsx:227-230`: `deleteDocument` removes the Storage object before deleting the DB row; a row-delete failure leaves metadata pointing to a deleted object.
   - Suggested fix: best-effort compensation or reorder where safe (e.g. delete row first for Vault or tolerate missing object on Open with cleanup).

5. **Auth submit/sign-out lack try/finally around awaited auth calls. — RESOLVED**
   - Evidence: `app/sign-in.tsx:50-84` awaited sign-in/sign-up without try/finally; `SettingsCloudSyncCard.tsx:98-110` awaited `signOut()` without try/finally.
   - **Resolution:** `app/sign-in.tsx:67-91` wraps the awaited auth call in `try/catch/finally`, shows a friendly error on thrown transport failures, and always resets `submitting` in `finally`. `SettingsCloudSyncCard.tsx:105-125` wraps `signOut()` in `try/catch/finally`, sets an inline error on AuthError/throw, redirects on success, and always resets `signingOut` in `finally`.

6. **Vault bucket server-side MIME allowlist missing. — RESOLVED**
   - Evidence: `supabase/migrations/004_vault_storage.sql:9-10` defined `file_size_limit` but no `allowed_mime_types`.
   - **Resolution:** Added `supabase/migrations/006_vault_mime_allowlist.sql:10-34`, updating `storage.buckets.allowed_mime_types` for `id = 'vault'` to the same 20 MIME types as `VAULT_ALLOWED_MIME_TYPES` in `src/lib/vaultRules.ts:176-197` (PDF/images/text/Office/ZIP/octet-stream; HTML/SVG/JS/executable excluded). Bucket stays private with its existing 20 MB limit. **Migration not yet applied live** — run migrations during QA.

7. **Root gate “Continue to Today” fallback on query error.**
   - `app/index.tsx:33-41` offers a “Continue to Today” link when the gate query fails; with H2 fixed, tabs will show the retry screen instead of data, so impact is limited, but the link lets users bypass onboarding while status is unknown.
   - Suggested fix: remove the fallback or keep only in `__DEV__`.

---

## Low (Open — awaiting approval)

1. **Vault signed URL TTL is 60 seconds.**
   - `src/lib/vaultStorage.ts:72` default `expiresIn = 60`; each Open resolves a fresh URL (`src/components/vault/DocumentCard.tsx` Open action → `DocumentsContext.getDocumentSignedUrl`) and errors are caught (`app/vault.tsx:60-68`), so expiry is handled cleanly; consider 300 seconds for slower devices/browser handoff.
2. **Unused direct dependency `expo-linking`.**
   - `package.json:25` lists `expo-linking`, but no `app/`/`src/` import uses it; `expo-router` already depends on it (`node_modules/expo-router/package.json:338`). Harmless; remove only if Expo Router compatibility is verified.
3. **`ProfileAvatar` has no image `onError` fallback.**
   - `src/components/profile/ProfileAvatar.tsx:79` renders `<Image>` for signed/external URLs; a broken image leaves an empty circle instead of initials. Consider `onError` to clear the resolved URI.
4. **`dataExport.ts` uses `as never` for table queries.**
   - `src/lib/dataExport.ts:28,39` bypasses typed table names; runtime queries are correctly user-scoped. Consider a typed per-table mapper later.
5. **`documents.ts` header comment is stale.**
   - `src/lib/documents.ts:4-7` says files live in Storage “until then Quick Create stores pending…” — Storage upload is implemented; consider updating the comment.

---

## Pass (with evidence)

### 1. Secrets & Git Hygiene — PASS
- `.gitignore:20-22` ignores `.env` and `.env.*` while keeping `!.env.example`.
- `git ls-files` contains only `.env.example` for env files; `git log --all --full-history --name-only` shows only `.env.example` in history. Local `.env` exists but is untracked.
- Local `.env` variable names are `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`; key format classification is a publishable key (`sb_publishable_…`), no `sb_secret_` / `service_role` marker present.
- Client env access is restricted to `src/lib/env.ts:16-22` and `src/lib/supabase.ts:9-16`; `.env.example:3-4` holds placeholders only.
- Tracked-file scan for `supabase.co`, `sb_secret_`, `service_role`, JWT-like tokens, private keys, and `EXPO_PUBLIC_` found only `.env.example`, docs, and `src/lib/env.ts` (no hardcoded credentials).

### 2. TypeScript, Build & Dependencies — PASS
- `npx tsc --noEmit` passes (including after the two High fixes); `npx expo-doctor` passes 20/20 checks.
- `console.log/warn/error/debug` scan across `app/` and `src/` returned none.
- No unreferenced `src/` files; `app/(tabs)/create.tsx:1-10` is an intentional `/quick-create` redirect required by the 5-tab contract.
- Tailwind remains v3: `package.json` declares `tailwindcss ^3.4.17`, `package-lock.json:8677-8678` resolves `3.4.19`; `global.css:1-3` contains only `@tailwind base/components/utilities`; no `@theme` syntax exists.
- All runtime dependencies are used directly, as config plugins (`app.json` expo-asset/sharing/notifications/image-picker), or are framework/platform-required (Expo/React Native/NativeWind/Metro); only Low item is the direct `expo-linking` dependency (`package.json:25`) which Expo Router already depends on (`node_modules/expo-router/package.json:338`).

### 3. Supabase Security & Storage — PASS (after H1)
- **Schema ⇄ contracts:** all 11 tables in `supabase/migrations/001_initial_schema.sql:27-237` plus additive `003_budget_income.sql:8-10` match `src/types/contracts.ts:81-303` column-for-column and enum-for-enum; `002_seed_idempotency.sql:13-21` adds only the two unique indexes.
- **RLS:** enabled on all 11 tables with select/insert/update/delete policies `auth.uid() = user_id` at `001_initial_schema.sql:297-333`; Storage policies scope `vault` (`004_vault_storage.sql:13-48`) and `avatars` (`005_avatars_storage.sql:21-58`) to `(storage.foldername(name))[1] = auth.uid()::text`.
- **Idempotent provisioning/triggers:** `set_updated_at()` is a plain trigger function (`001_initial_schema.sql:14-22`); trigger loop drops/recreates triggers for all 11 tables (`001_initial_schema.sql:242-258`); `handle_new_user()` is `security definer` with `set search_path = public` and `on conflict (user_id) do nothing` (`001_initial_schema.sql:264-292`); trigger is dropped/recreated (`001_initial_schema.sql:289-292`).
- **Query scoping:** every data-layer query filters `user_id` (or passes the authenticated `userId` on insert/upsert) and writes verify affected rows. Representative references: `src/lib/tasks.ts:35-40,106-112`; `src/lib/bills.ts:56-61,146-153`; `src/lib/calendarEvents.ts:42-47,95-101`; `src/lib/expenses.ts:35-40,80-86`; `src/lib/notes.ts:24-29,62-68`; `src/lib/consumables.ts:36-41,80-88`; `src/lib/documents.ts:26-31,79-84`; `src/lib/onboarding.ts:33-38,44-48`; `src/lib/safety.ts:30-46,61-95`; `src/lib/profile.ts:40-49`; `src/lib/dataExport.ts:24-44`.
- **Storage privacy & signed URLs:** `vault` and `avatars` buckets are `public = false` (`004_vault_storage.sql:9-10`, `005_avatars_storage.sql:10-17`). `createSignedUrl` is used for both (`src/lib/profile.ts:82-90`; `src/lib/vaultStorage.ts:72-84`); no `getPublicUrl` exists (only explanatory comment at `src/lib/profile.ts:13`).
- **Avatar validation/refresh:** MIME/size validated in `src/lib/profileRules.ts:104-117` and `src/lib/profile.ts:54-70`; 1-hour signed URLs (`AVATAR_SIGNED_URL_EXPIRES_IN`, `profile.ts:16-17,82`) refreshed on focus/refetch/upload via `refreshKey` (`src/components/profile/ProfileAvatar.tsx:17,32,53-67`), with same-path image retained during refresh and stale path URLs dropped.
- **Vault validation/expiry:** H1 added `VAULT_MAX_BYTES` + `validateVaultFile` (`src/lib/vaultRules.ts:174-226`), enforced before `fetch` and after byte read (`src/lib/vaultStorage.ts:34-55`), and in the file picker (`src/components/quick-create/SupplyDocumentQuickForm.tsx:80-95`). Each Vault Open creates a fresh 60-second signed URL (`src/lib/vaultStorage.ts:72-84`, `app/vault.tsx:60-68`), rejects pending paths, and surfaces failures through the action banner.

### 4. Logic, Edge Cases & Cross-Screen Connections — PASS (after H2)
- **Auth & onboarding redirect:** root gate maps `signed-out → /sign-in`, `incomplete → /onboarding`, `complete → /today` (`app/index.tsx:16-49`); tabs layout repeats the guard and now shows a retry state on `error` (H2 fixed, `app/(tabs)/_layout.tsx:42-71`); sign-in redirects signed-in users back to `/` (`app/sign-in.tsx:39-40`); onboarding completion calls `completeOnboarding` then `markCompleted` + `/today` (`app/onboarding.tsx:173-198`); context state machine `src/context/OnboardingContext.tsx:53-91`. No redirect loops found.
- **Tasks / Calendar / Budget sync:** task toggles update shared `TasksContext` (`src/context/TasksContext.tsx:179-205`) consumed by Today (`app/(tabs)/today.tsx:27-38`) and Plan Tasks/Calendar (`PlanCalendarView.tsx:27-38`). `markBillPaid` updates shared `BudgetContext` bills and appends the linked expense (`src/context/BudgetContext.tsx:179-209`); Today’s `NextBillSlot` and budget summary read the same context (`today.tsx:40-61`); Plan Calendar reads `useBudget` and passes bills into the month model (`src/components/plan/PlanCalendarView.tsx:50-58,69-74`); paid/due dot coloring is derived from those bills (`src/components/plan/CalendarGrid.tsx:81`, `src/lib/calendarRules.ts:393`); Budget renders Paid state from the same bills (`app/(tabs)/budget.tsx:114-122`).
- **Quick Create FAB:** route + active Plan subview build suggestion params (`src/components/navigation/QuickCreateButton.tsx:12-17`, `QuickCreateHeaderButton.tsx:18-24`, `app/(tabs)/plan.tsx:20-27`); all five validators exist (`src/lib/quickCreateRules.ts:258,301,363,411,451,473,508`); forms call shared context mutations, catch errors, and call `onSaved` (`TaskQuickForm.tsx:40-64`, `MoneyQuickForm.tsx:43-89`, `SupplyDocumentQuickForm.tsx:91-145`, `QuickCreateSheet.tsx:76-87`), so target screens refresh from context state.
- **Safety & ICE Card:** pet care is gated on `home_profile.has_pets` (`src/components/safety/SafetyForm.tsx:44,261`) and passed to PDF generation (`SafetyForm.tsx:131`; `src/lib/safetyRules.ts:197-215,249`); missing values render “Not provided”/“No emergency contacts saved.” and HTML is escaped; offline PDF export via `expo-print`/`expo-sharing` (`src/lib/icePdfExport.ts:18-38`).
- **Settings & Profile:** Settings is on the root Stack with `< Back` (`app/settings/index.tsx:56`), Profile is on the root Stack with `< Settings` (`app/settings/profile.tsx:231`); both live under `app/settings/` outside `(tabs)` and the root Stack (`app/_layout.tsx:48-62`) hides the bottom tab bar. Android Expo Go digest guard detects Expo Go (`src/lib/digestNotifications.ts:15-16,22-35`), skips all native notification calls (`digestNotifications.ts:77,109,120,132,168-174`), validates/uses only `{ name, importance: AndroidImportance.DEFAULT }` on channel setup (`digestNotifications.ts:141-159`), and the context still saves the preference with a subtle info note.

### 5. Error Handling & Performance — PASS (with Medium/Low follow-ups)
- Contexts expose `loading`, `refreshing`, `error`, `actionError`, and mutation methods catch/rollback or surface failures: `TasksContext.tsx:64-111`, `BudgetContext.tsx:82-139`, `CalendarDataContext.tsx:58-105`, `NotesContext.tsx:52-98`, `ConsumablesContext.tsx:64-110`, `DocumentsContext.tsx:74-120`, `SafetyContext.tsx:65-120`; screens render `InlineError` + retry/dismiss and pull-to-refresh controls (`today.tsx:137-152`, `budget.tsx:78-91`, `PlanCalendarView.tsx:167-178`, `vault.tsx:133-151`, `notes.tsx`, `supplies.tsx`, `safety.tsx`).
- `void` async handlers are paired with `.catch` or call context mutations that catch internally (e.g. `app/vault.tsx:74-76,170`, `app/(tabs)/today.tsx:68-70`, `app/(tabs)/budget.tsx:51-53`, `app/supplies.tsx:36-40`, `app/notes.tsx:56-57`); remaining auth/flow gaps are documented as Medium #5.
- **Lists/keys:** no `FlatList`/`SectionList` usage; ScrollView `.map` render sites use stable keys (`app/notes.tsx:153`, `app/supplies.tsx:96`, `app/vault.tsx:161`, `app/(tabs)/today.tsx:74`, `app/(tabs)/budget.tsx:114,141`, `app/(tabs)/more.tsx:82`).
- **Performance follow-ups:** duplicate context refetches on auth token refresh and “Sync now” false-success are tracked in Medium #1–#2; no other duplicate fetches or unnecessary re-render hotspots were confirmed.

## Checklist rollup

| # | Checklist area | Result |
|---|---|---|
| 1 | Secrets & Git Hygiene | **PASS** |
| 2 | TypeScript, Build & Dependencies | **PASS** (Low note: `expo-linking`) |
| 3 | Supabase Security & Storage | **PASS after H1 + Medium #6** (migration `006_vault_mime_allowlist.sql` to apply live) |
| 4 | Logic, Edge Cases & Cross-Screen Connections | **PASS after H2** |
| 5 | Error Handling & Performance | **PASS with open Medium/Low follow-ups** |

## Audit limitations
- Live Supabase project migrations/RLS, authenticated CRUD, Vault/avatar Storage uploads/signed URLs, notification delivery, and native PDF/share/export flows were not exercised in this environment (no credentials/device/emulator); they remain on the manual QA checklist in `STATE.md`.
