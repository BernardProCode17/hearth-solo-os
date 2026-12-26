# Hearth — Solo OS v1.0 RC — Production Readiness Audit

- **Audit date:** 2026-12-18
- **Baseline:** `0d9c731` (`[C10] fix Android notification channel null error and Expo Go guard`)
- **Scope:** read-only production-readiness audit across secrets/Git hygiene, TypeScript/build/dependencies, Supabase schema/RLS/Storage, cross-screen logic, and error handling/performance. High findings were fixed in the follow-up `[AUDIT]` commit; Medium #1, #2, #5, #6 were fixed in `[AUDIT] fix medium items #1, #2, #5, #6`; Medium #3, #4, #7 and the strict Vault MIME allowlist were completed in the 2026-12-20 wrap-up commit `fix(v1.0): resolve 4 medium audit items and add vault mime allowlist`; the 5 Low items were resolved in v1.12.0 (see the v1.12.0 wrap-up at the end of this report).
- **Limitations:** no live Supabase project/session, Android/iOS device, or emulator was available in this environment. Live RLS, Storage uploads, notification delivery, and native runtime behavior remain manual-QA items (see `STATE.md`).
- **v1.4 re-audit (2026-12-20, baseline `501ba6f`):** full C0 → v1.4 audit appended at the bottom (“v1.4 Full Audit”) — verdict **Ready for beta; needs fixes before public store submission**; no Critical/High code-security findings; the 4 device-QA UX Low fixes shipped in `a243085` (`fix(v1.4): quick-create calendar pickers and device-QA visual polish`).

## Verification commands

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (after High fixes and Medium #1/#2/#5/#6 fixes) |
| `npx expo-doctor` | **PASS** — 20/20 checks passed |
| Secret / hardcoded credential scan (`git grep` across tracked files) | **PASS** — no hardcoded URLs/keys/tokens |
| `.env` ignore + Git history check | **PASS** — `.env` ignored, never tracked; history contains only `.env.example` |
| `console.log/warn/error/debug` scan in `app/`, `src/` | **PASS** — none |
| Unreferenced `src/` file scan | **PASS** — none |
| `validateVaultFile` node check (strict allowlist: PDF/JPEG/PNG/WebP/HEIC/HEIF accept; HTML/SVG/JS/text/CSV/Office/ZIP/octet-stream/null reject; >20 MB and empty reject; exactly 20 MB accept) | **PASS** (23/23, after wrap-up) |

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
  - Added pure `VAULT_MAX_BYTES` (20 MB), `normalizeVaultMimeType`, and `validateVaultFile` in `src/lib/vaultRules.ts:173-218`; the allowlist is now strict (`VAULT_ALLOWED_MIME_TYPES`, `lines 182-189`: PDF/JPEG/PNG/WebP/HEIC/HEIF only — HTML/SVG/JS/executable, text/Office/ZIP, unknown/missing MIME, and empty/oversized files are rejected).
  - `uploadVaultFile` now validates MIME/size **before** reading the URI (`src/lib/vaultStorage.ts:34-40`), rejects actual bytes over 20 MB after reading (`vaultStorage.ts:50-55`), uploads with the normalized MIME (`vaultStorage.ts:57-63`), and stores the real byte length as `size_bytes` (`vaultStorage.ts:65-69`).
  - `SupplyDocumentQuickForm.handlePickFile` validates the picked asset before accepting it and clears stale errors (`src/components/quick-create/SupplyDocumentQuickForm.tsx:80-95`).
- **Verification:** `npx tsc --noEmit` passed; node check confirmed `application/pdf` accepted, `text/html` rejected, >20 MB rejected, missing MIME normalized to `application/octet-stream`.
- **Residual note:** the server-side `vault` bucket MIME allowlist is enforced by Medium #6 (`supabase/migrations/006_vault_mime_allowlist.sql`), which now sets the strict 6-type allowlist plus an explicit 20 MB cap; **still to be run manually in the Supabase SQL Editor** (not applied live from this environment).

### H2 — Onboarding gate query error fell through to protected tabs — **FIXED**
- **Checklist area:** Logic / Auth & Onboarding redirects.
- **Evidence (pre-fix):**
  - `app/(tabs)/_layout.tsx:38-53` handled `loading`, `incomplete`, and `signed-out` but not `status === "error"`. On a `home_profile` fetch failure (e.g. transient network error during token refresh), tabs rendered with all data contexts `ready = false`, showing empty screens with no retry path instead of the documented retry state (`src/context/OnboardingContext.tsx:43-91`, `app/index.tsx:20-44`).
- **Fix applied:**
  - `app/(tabs)/_layout.tsx` now destructures `errorMessage` + `refresh` (`line 40`) and renders an `EmptyState` retry screen when `status === "error"` (`lines 46-63`) before the `incomplete` / `signed-out` redirects (`lines 63-71`).
- **Verification:** `npx tsc --noEmit` passed. Redirect order remains: loading → error retry → incomplete → `/onboarding` → signed-out (non-dev) → `/sign-in` → tabs.

---

## Medium (All resolved — #1, #2, #5, #6 on 2026-12-18; #3, #4, #7 on 2026-12-20)

1. **Cloud Sync can report success when one or more refreshes failed. — RESOLVED**
   - Evidence: `src/components/settings/SettingsCloudSyncCard.tsx:38-49` awaited `Promise.all([...context.refresh()])`, but each context `refresh()` caught errors and resolved, so “Synced just now.” always showed; `OnboardingContext` was not refreshed.
   - **Resolution:** All data context `refresh()` functions now return `Promise<boolean>` (true/false): `TasksContext.tsx:36,99-113`; `BudgetContext.tsx:46,123-141`; `CalendarDataContext.tsx:33,93-107`; `NotesContext.tsx:31,87-100`; `ConsumablesContext.tsx:34,99-112`; `DocumentsContext.tsx:46,109-122`; `SafetyContext.tsx:39,103-122`. `OnboardingContext.refresh` is now an async boolean refresh (`OnboardingContext.tsx:29,93-106`). `SettingsCloudSyncCard.tsx:21,39-57` refreshes onboarding + all seven data contexts and shows “Synced just now.” only when `results.every(...)` is true, otherwise “Some data could not be refreshed.” (same message in catch).

2. **Duplicate table fetches on auth token refresh. — RESOLVED**
   - Evidence: loader effects depended on the `user` object identity instead of `user?.id`/ready state.
   - **Resolution:** Loader effects now depend on `ready` + `user?.id` (`TasksContext.tsx:97`, `BudgetContext.tsx:121`, `CalendarDataContext.tsx:91`, `NotesContext.tsx:85`, `ConsumablesContext.tsx:97`, `DocumentsContext.tsx:107`, `SafetyContext.tsx:101`) and refresh callbacks also key on `user?.id` + `onboardingStatus` (`TasksContext.tsx:113`, `BudgetContext.tsx:141`, `CalendarDataContext.tsx:107`, `NotesContext.tsx:100`, `ConsumablesContext.tsx:112`, `DocumentsContext.tsx:122`, `SafetyContext.tsx:122`). `OnboardingContext` derives `userId` and keys its loader on `[initializing, userId]` (`OnboardingContext.tsx:48,91`). Auth token refresh creates a new user object with the same id, so tables no longer refetch.

3. **Bill-payment compensation ignores the revert failure. — RESOLVED**
   - Evidence (pre-fix): `src/lib/bills.ts:175-196` (now `189-205`): if the linked expense insert failed, the revert `.update({ is_paid: false, last_paid_at: null })` was not checked; a failed revert left the bill `is_paid = true` with no expense row.
   - **Resolution:** `markBillPaid` now captures the revert result (`src/lib/bills.ts:193-198`). When the revert itself fails, it throws a combined error ("Bill payment could not be recorded, and the bill could not be reset to unpaid. Refresh and try again.", `lines 199-203`) instead of hiding the inconsistent state; otherwise the original expense error is thrown as before (`line 204`).

4. **Multi-step writes can partially succeed without rollback. — RESOLVED**
   - Evidence (pre-fix):
     - `src/lib/safety.ts:60-95`: `emergency_card` upsert succeeded before the `profiles` default-contact upsert; if the second failed, the card was saved but profile sync was not (error was shown; retry worked).
     - `src/context/DocumentsContext.tsx:227-230`: `deleteDocument` removed the Storage object before deleting the DB row; a row-delete failure left metadata pointing to a deleted object.
   - **Resolution:**
     - `src/lib/safety.ts:52-79,87-139`: `saveSafetyCard` snapshots the existing `emergency_card` row first (`line 91`). If the `profiles` upsert fails or returns no row (`line 127`), `restoreEmergencyCard` restores that snapshot (upserts the previous values, or deletes the just-created row when there was no prior card) before the error is thrown; if the restore also fails, a distinct "could not be rolled back" error is thrown (`lines 129-134`). The card stays the source of truth.
     - `src/context/DocumentsContext.tsx:229-234`: `deleteDocument` now deletes the `documents` row first (`line 232`), updates local state, then best-effort removes the Storage object (`line 234`, removal errors swallowed). A leftover Storage object is invisible; a surviving row pointing at a deleted file would break Open.

5. **Auth submit/sign-out lack try/finally around awaited auth calls. — RESOLVED**
   - Evidence: `app/sign-in.tsx:50-84` awaited sign-in/sign-up without try/finally; `SettingsCloudSyncCard.tsx:98-110` awaited `signOut()` without try/finally.
   - **Resolution:** `app/sign-in.tsx:67-91` wraps the awaited auth call in `try/catch/finally`, shows a friendly error on thrown transport failures, and always resets `submitting` in `finally`. `SettingsCloudSyncCard.tsx:105-125` wraps `signOut()` in `try/catch/finally`, sets an inline error on AuthError/throw, redirects on success, and always resets `signingOut` in `finally`.

6. **Vault bucket server-side MIME allowlist missing. — RESOLVED**
   - Evidence: `supabase/migrations/004_vault_storage.sql:9-10` defined `file_size_limit` but no `allowed_mime_types`.
   - **Resolution:** `supabase/migrations/006_vault_mime_allowlist.sql:14-33` now upserts the private `vault` bucket (`public = false`) with an explicit `file_size_limit = 20971520` (20 MB) and the strict allowlist matching `VAULT_ALLOWED_MIME_TYPES` in `src/lib/vaultRules.ts:182-189`: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif` (no HTML/SVG/JS/executable, no text/Office/ZIP, no `application/octet-stream`). Client validation (`src/lib/vaultRules.ts:201-218`) and the file picker MIME filter (`src/components/quick-create/SupplyDocumentQuickForm.tsx:76-77`) use the same list. **Migration not yet applied live** — run `006` manually in the Supabase SQL Editor (or `supabase db push`) during QA.

7. **Root gate “Continue to Today” fallback on query error. — RESOLVED**
   - Evidence (pre-fix): `app/index.tsx:33-41` offered a “Continue to Today” link when the gate query failed; with H2 fixed tabs show the retry screen instead of data, so impact was limited, but the link let users bypass onboarding while status was unknown.
   - **Resolution:** Removed the fallback and its now-unused `Pressable`/`Text`/`router` imports (`app/index.tsx:1-41`). The error state now renders only the retry `EmptyState` (`lines 20-35`), and protected tabs keep the H2 retry screen (`app/(tabs)/_layout.tsx`).

---

## Low (All 5 resolved — v1.12.0)

1. **Vault signed URL TTL is 60 seconds. — RESOLVED (v1.12.0)**
   - `src/lib/vaultStorage.ts` `getVaultSignedUrl` default TTL is now **300 seconds** (was 60), with a doc comment; callers that pass an explicit TTL (signed-URL cache, ID/condition previews) are unchanged and each Open still resolves a fresh URL.
2. **Unused direct dependency `expo-linking`. — RESOLVED (no change needed)**
   - Closed during the v1.6.1 auth work: `expo-linking` is now imported directly by `app/auth-callback.tsx`, `app/reset-password.tsx` and `src/context/AuthContext.tsx` (`Linking.createURL`, `getInitialURL`, `addEventListener`), and remains a peer dependency of `expo-router`. Dependency kept.
3. **`ProfileAvatar` has no image `onError` fallback. — RESOLVED (v1.5.2)**
   - `src/components/profile/ProfileAvatar.tsx` renders through `expo-image` with `onError={handleImageError}`: a broken signed/external URL invalidates the cached URL, falls back to the initials badge, shows the short reason, and offers a Retry control.
4. **`dataExport.ts` uses `as never` for table queries. — RESOLVED (v1.12.0)**
   - `src/lib/dataExport.ts` now uses a typed `TABLE_FETCHERS` map (`{ [K in ExportTableKey]: (userId) => Promise<TableContracts[K]["Row"][]> }`) with literal `.from("…")` calls per table (`unwrapRows` / `unwrapSingleRow` helpers) and a keyed `fetchAllUserData`; the `from(table as never)` and `as T` casts are gone. Queries stay user-scoped (`eq("user_id", userId)`), list tables are ordered by `created_at` ascending, and single-row tables (`profiles`, `home_profile`, `emergency_card`) still export as 0/1-row arrays.
5. **`documents.ts` header comment is stale. — RESOLVED (no change needed)**
   - `src/lib/documents.ts` header now describes the private `vault` Storage bucket, per-user folder RLS and signed-URL previews (the old “pending” wording is gone).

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
| 2 | TypeScript, Build & Dependencies | **PASS** (Low #2 closed — `expo-linking` is used directly) |
| 3 | Supabase Security & Storage | **PASS after H1 + Medium #6** (strict `vault` allowlist + 20 MB cap; run `006_vault_mime_allowlist.sql` manually in the Supabase SQL Editor) |
| 4 | Logic, Edge Cases & Cross-Screen Connections | **PASS after H2 + Medium #7** |
| 5 | Error Handling & Performance | **PASS after Medium #3/#4/#5** (all 5 Low items resolved — v1.12.0) |

## Audit limitations
- Live Supabase project migrations/RLS, authenticated CRUD, Vault/avatar Storage uploads/signed URLs, notification delivery, and native PDF/share/export flows were not exercised in this environment (no credentials/device/emulator); they remain on the manual QA checklist in `STATE.md`.

## Audit wrap-up (2026-12-20)
- Wrap-up commit: `fix(v1.0): resolve 4 medium audit items and add vault mime allowlist` — resolved Medium #3 (bill-payment revert result checked), #4 (Safety card restored when the profile mirror fails; Vault delete row-first), #7 (root-gate bypass removed), and tightened Medium #6 (`006_vault_mime_allowlist.sql`) to the strict PDF/JPEG/PNG/WebP/HEIC/HEIF allowlist with an explicit 20 MB cap, aligned with `VAULT_ALLOWED_MIME_TYPES` and the file-picker MIME filter.
- Verification: `npx tsc --noEmit` PASS (0 errors); Node check of `validateVaultFile` PASS (23/23 — 6 accepted types, HTML/SVG/JS/text/CSV/Office/ZIP/octet-stream/null rejected, empty and >20 MB rejected, exactly 20 MB accepted).
- **Manual step still required:** `supabase/migrations/006_vault_mime_allowlist.sql` has NOT been applied to a live Supabase project from this environment (no project/CLI/credentials). Run it in the Supabase SQL Editor (or `supabase db push`) — the bucket stays private and gets the strict allowlist + 20 MB cap.
- The 5 Low items remain open for approval (unchanged by this wrap-up).

---

# v1.4 Full Audit — C0 → v1.4 (2026-12-20, baseline `501ba6f`, docs after `a243085`)

- **Verdict: Ready for beta (internal TestFlight / Play internal testing) — Needs fixes before public store submission.** No **Critical** and no **High code-security** findings: RLS/Storage isolation is strict across all 15 migrations, the secrets scan is clean, `tsc` is 0 errors, and compensation/rollback paths are in place. The blockers are **store-compliance/config** (account deletion, Privacy Policy/Terms, icon/splash schema, version/bundle identity).
- **Scope:** all 5 areas — TypeScript/build/static health, functional & logic flows (Auth/Onboarding → Today → Budget → Work → Supplies → Notes → More), security & privacy (migrations `001`–`015`, Storage policies, ID card masking), visual/UX consistency (code-level, 360–390 px), performance & store readiness.

## Verification commands (read-only)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (0 errors) |
| `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` | 2 dead imports (`app/work.tsx:4`, `src/components/profile/ProfileAvatar.tsx:6`) |
| `npx expo-doctor` | **19/20** — app config schema fails: `app.json` top-level `splash` not allowed (SDK 58) |
| Secret / `console.*` / `as any` scan (168 files in `app/` + `src/`) | **PASS** — 0 hits (only the explanatory `getPublicUrl` comment at `src/lib/profile.ts:13`) |
| Migration RLS matrix `001`–`015` | **PASS** — every table has RLS enabled + own-row policies |
| Storage policies `004`/`005`/`006` | **PASS** — private buckets, `auth.uid()` folder isolation, 6-MIME / 20 MB vault cap |
| Dep usage scan | `expo-linking` unused (0 hits); framework-required deps (`expo-asset`/`expo-font` via plugin/font packages, gesture-handler/reanimated/screens/worklets/web) expected |

## Critical
**None.**

## High — public-release blockers (compliance/config, no code-security issue)

- **H1 — No in-app account deletion.** 0 hits for delete-account in `app/`/`src/`; only sign-out exists (`SettingsSignOutCard` in `src/components/settings/SettingsCloudSyncCard.tsx`). Apple 5.1.1(v) and Google Play data deletion require in-app deletion. *Fix:* Settings → Data & Safety “Delete account” (two-step confirm) → best-effort delete `vault`/`avatars` objects under `<uid>/` → Supabase Edge Function (service role) deletes the `auth.users` row (all 22 tables + `feedback` cascade) → `signOut()` → `/sign-in`.
- **H2 — No Privacy Policy / Terms links.** 0 hits for privacy/terms. *Fix:* add rows to `SettingsDataSafetyCard` (`Linking.openURL`), host pages, add URLs to App Store Connect + Play listing + data-safety form.
- **H3 — App icon / splash schema / build identity.** `app.json`: no `icon`, no `android.adaptiveIcon.foregroundImage` (lines 18–20 only set `backgroundColor`), top-level `splash` (lines 9–11) invalid in SDK 58 (expo-doctor failure); `version` `1.0.1` (`app.json:5`, `package.json:3`) vs shipped v1.4; iOS bundle `com.hearth.solo-os` vs Android package `com.hearth.soloos`; no `eas.json`. *Fix:* add icon assets + `expo-splash-screen` plugin (`backgroundColor: "#EFF6FF"`), bump to `1.4.0`, align bundle IDs, add `eas.json` + production env.

## Medium

- **M1 — Unpaginated queries + ScrollView lists (scaling).** `select("*")` 58×, `.limit()` 0×, `FlatList` 0× (35 `<ScrollView>` map lists). Fine at solo-household size; expenses, `purchase_items`, `work_shifts`, `notes` grow unbounded. *Fix:* add `.limit()`/range pagination + `FlatList` (with `keyExtractor`/memo) for the longest lists.
- **M2 — Onboarding transport partial write.** `src/lib/onboarding.ts` (`completeOnboarding`, `options.transport` block): `home_profile` upsert runs before the `profiles` transport update; a failed second write leaves home setup saved without transport (retry-safe, error surfaced). *Fix:* tolerate/retry or document as accepted.
- **M3 — Signed-URL fan-out.** `src/components/renter/ConditionPhotoThumb.tsx:22` resolves a fresh signed URL per mounted photo (lease screen with many rooms → N Storage calls); `src/components/ids/IdPhotoThumb.tsx` does the same per revealed card. *Fix:* per-screen `path → signedUrl` cache (TTL-aware) or batch helper.
- **M4 — Segmented control counts can crowd at 360 px.** `src/components/ui/SegmentedControl.tsx:40-52` (`px-2`, `numberOfLines={1}`); `app/lease.tsx:469` renders `Move-In (n) | Move-Out (n)` — 2-digit counts get tight. *Fix:* `px-1.5` + slightly smaller label text or cap the count label.
- **M5 — Dead imports under stricter TS flags.** `app/work.tsx:4` (`router`), `src/components/profile/ProfileAvatar.tsx:6` (`hearthTokens`). *Fix:* remove.
- **M6 — Version drift.** `app.json:5` / `package.json:3` = `1.0.1` vs v1.4 (folded into H3).

## Low

- **L1 — Quick Create raw date inputs → FIXED (`a243085`).** `TaskQuickForm.tsx`, `EventQuickForm.tsx`, `MoneyQuickForm.tsx` now use `CalendarDateField` (task optional, event required, expense defaults today) instead of `YYYY-MM-DD` text fields; validators already accept the `""`/ISO values it emits.
- **L2 — ExIn comparison pill → FIXED (`a243085`).** `ExInView.tsx` now renders a compact single-line pill (`+$1,408.07 vs. last mo` / `-$… vs. last mo` / `Same as last month`) with `numberOfLines={1}` and `style={{ flexShrink: 1 }}` so it never crowds/clips on narrow screens.
- **L3 — Notebook chip truncation → FIXED (`a243085`).** `NotebookPickerChips.tsx` chip title now `max-w-[150px]` + `numberOfLines={1}` (clean ellipsis, no clipping).
- **L4 — Chip tap height / bottom safe-area → FIXED (`a243085`).** `OptionChipGroup.tsx` chips `py-2` + row `gap-2.5` (Settings “Shared laundromat” etc.); `MarkBoughtSheet.tsx` sheet `paddingBottom: insets.bottom + 20`, supply-chip row `gap-2.5`, chips `py-2`.
- **L5 — Auth session in AsyncStorage** (`src/lib/supabase.ts:16`) rather than SecureStore — documented web/native parity tradeoff; consider a SecureStore adapter on native.
- **L6 — `dataExport.ts:32,43` `as never`** (previous Low #4, still open — optional typed per-table mapper).
- **L7 — `ProfileAvatar` missing `onError`** (previous Low #3, still open — broken image leaves an empty circle; add `onError` to clear the URI).
- **L8 — `documents.ts:4-7` stale “pending” comment** (previous Low #5, still open — one-line comment fix).
- **L9 — `expo-linking` unused** (previous Low #2, still open — 0 usages in `app/`/`src/`).
- **L10 — “Today” computed per render** — a screen left open past midnight shows the previous day until re-render/refresh (minor).
- **Sign-out icon confirmed:** `MoreSignOutButton.tsx:67` uses `log-out-outline` (door + arrow) with the in-app confirmation modal — no change needed.

## Previous 5 Low items — disposition

| # | Item | Status | Disposition |
|---|---|---|---|
| 1 | Vault signed-URL TTL 60 s | default bumped to 300 s (v1.12.0) | **Closed** |
| 2 | `expo-linking` unused | used directly by auth-callback / reset-password / AuthContext since v1.6.1; expo-router peer dependency | **Closed** — dependency kept |
| 3 | `ProfileAvatar` `onError` | `expo-image` `onError` + initials fallback + Retry (v1.5.2) | **Closed** |
| 4 | `dataExport` `as never` | typed per-table `TABLE_FETCHERS` map (v1.12.0) | **Closed** |
| 5 | `documents.ts` stale comment | header describes the private `vault` bucket + signed URLs | **Closed** |

## Security & privacy evidence (PASS)

- **RLS matrix `001`–`015`:** `001_initial_schema.sql:297-333` dynamic loop enables RLS + 4 own-row policies (`to authenticated`, `auth.uid() = user_id`) on all 11 core tables; `007_feedback.sql` = insert + select only (intentional, no update/delete/anon); `008` `purchase_items` 4; `011` `jobs` + `work_shifts` 4 each (+ job-ownership check on shift writes); `012` `purchase_lists` 4; `013` `maintenance_requests`/`lease_profiles`/`condition_logs` 12; `014` `notebooks`/`vehicles` 8; `015` `id_cards`/`contacts` 8. `002/003/009/010` are column/index-only (no new tables).
- **Storage:** `004_vault_storage.sql:9-51` private `vault` + 4 policies gated on `(storage.foldername(name))[1] = auth.uid()::text`; `006_vault_mime_allowlist.sql:14-33` upserts `public = false`, 20 MB, strict 6-MIME allowlist; `005_avatars_storage.sql:10-58` private `avatars` (5 MB, 3 image MIMEs, 4 policies). Client: `validateVaultFile` before reading + byte cap after read (`src/lib/vaultStorage.ts:34-55`), `createSignedUrl` only — **no `getPublicUrl`** in code.
- **ID card privacy:** document numbers masked by default (`maskDocumentNumber`, last 4 visible), tile reveal state resets on card change/refresh, front/back scans hidden behind the reveal gate, signed URLs held only in component state, **no ID data in AsyncStorage** (only digest prefs + the Supabase session) and **no `console.*`** anywhere in `app/`/`src/`.
- **`handle_new_user()`** is `security definer` with `set search_path = public` (`001:264-292`).

## Functional spot-check notes

Funds math is integer-cent + NaN-safe (`src/lib/fundsRules.ts:39+`); bill-payment revert checked (`src/lib/bills.ts:190-201`); purchase supply-sync revert (`src/context/PurchasesContext.tsx:418,469`); ExIn last-month source + delta (`src/lib/exInRules.ts:80,90`); Today greeting (`app/(tabs)/today.tsx:62,144`); Notes notebook delete mirrors FK SET NULL; ID delete row-first + upload compensation; fill levels gated on `track_fill_level`; timezone handled via local ISO + local-noon timestamps (`combineLocalDateTime`, `isoDateToNoonTimestamp`); main lists have empty states. Only logic nit is **M2**.

## App Store / Google Play submission gaps

- In-app account deletion (H1) + deletion URL for Play data-safety form.
- Privacy Policy + Terms URLs in-app and in both listings (H2).
- App icon + adaptive foreground, splash via `expo-splash-screen` plugin (H3), version `1.4.0`, aligned bundle IDs, `eas.json` + production env vars.
- Store metadata: descriptions, keywords, screenshots (6.7"/6.5" iOS, phone/7" Play), age rating, Play Data Safety form, App Privacy “nutrition label”.
- Review test account + demo notes (Supabase email confirmation must be handled).
- iOS export-compliance flag (`ITSAppUsesNonExemptEncryption`), notification permission strings.
- **Custom SMTP** for Supabase auth emails (project setting, not in repo) so signup/reset emails come from a branded sender and avoid rate limits.
- Live-device QA of RLS/Storage/notifications/PDF/share (see `STATE.md` Next Step).

## Limitations

- No live device/emulator or authenticated network session was available in this environment: `tsc`, `expo-doctor`, static scans, migration/policy review, and code-level logic/UX/perf review were executed; live RLS, Storage uploads/signed URLs, notifications, and native PDF/share remain manual QA.

---

## v1.12.0 wrap-up (2026-12-26) — 5 Low items resolved

- **Low #1 — FIXED:** `src/lib/vaultStorage.ts` `getVaultSignedUrl` default TTL **60 s → 300 s** (doc comment added; explicit-TTL callers unchanged).
- **Low #4 — FIXED:** `src/lib/dataExport.ts` `as never` casts replaced with a typed per-table fetcher map (`ExportTableKey` → `TableContracts[K]["Row"]`) using literal `.from("…")` calls; queries stay user-scoped and list tables stay `created_at` ascending.
- **Low #2 / #3 / #5 — VERIFIED ALREADY RESOLVED** (see the Low section above): `expo-linking` is imported directly by the auth deep-link code, `ProfileAvatar` has an `expo-image` `onError` fallback since v1.5.2, and the `documents.ts` header comment already describes the private `vault` bucket.
- **Verification:** `npx tsc --noEmit` PASS (0 errors); `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` PASS (0 errors); 102 v1.12.0 Node rule checks PASS; `npx expo export --platform web` bundled every route (including the new `*-tab` launcher routes); migration `027_access_tags.sql` pushed with `npx supabase db push --remote --yes` (`migration list --remote` shows 001–027 matching; REST probe `profiles?select=access_tags,is_admin` → HTTP 200).
- **Same release:** full Hearth → Keepwell OS rename (scheme `keepwell`, iOS bundle / Android package `com.keepwellos.app`, `keepwell:*` AsyncStorage keys with a one-time legacy `hearth:*` fallback read, `KW-` ticket prefix for new tickets with existing `HEA-…` rows untouched, `keepwell-*` export filenames, `keepwellTokens` / `KeepwellMark` / `KeepwellSplash` / `KEEPWELL_APP_VERSION`), server-managed access tags (`admin` / `promoter` / `tester`), and bottom menu bar customization (Settings → App settings; Today, + and More pinned).

