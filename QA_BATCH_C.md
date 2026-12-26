# QA Batch C — Security & QA Verification (2026-12-26)

**Scope:** Keepwell OS `v1.14.0`, baseline commit `28059ef` (main = origin/main). Security + QA verification only —
no feature changes, no schema migration, no production data touched, no real user account deleted.

**Verdict:** every static check **PASS**, live 2-account execution **PENDING_ENV** (needs two disposable test
accounts), **0 security bugs found → app code left untouched**.

| # | Check | Result |
|---|---|---|
| 1 | `service_role` / `SUPABASE_SERVICE_ROLE_KEY` / secret scan (app repo) | **PASS** |
| 2 | `SUPABASE_SERVICE_ROLE_KEY` appears only inside `supabase/functions/**` | **PASS** |
| 3 | Export bundle scan (`npx expo export --platform android` → `.hbc`) | **PASS** |
| 4 | RLS enabled + `auth.uid()` scoping on every user-owned table (`001`–`027`, 26 tables) | **PASS** |
| 5 | Guard triggers on `profiles.is_admin` / `profiles.access_tags` | **PASS** |
| 6 | Private Storage bucket policies (`<uid>/…` path isolation, `vault` + `avatars`) | **PASS** |
| 7 | Signed-URL TTLs (Vault / ID files 300 s, profile photo 3600 s) | **PASS** |
| 8 | Live 2-account cross-account denial run (`scripts/qa-rls-check.mjs`) | **PENDING_ENV** |
| 9 | Temp export dir removed, working tree clean | **PASS** |
| — | Issues found & fixed | **none** (no app code changed) |

---

## 1. Secret / `service_role` audit — PASS

Scanned the whole app repo (`app/`, `src/`, `assets/`, `app.json`, `eas.json`, `.env.example`, `supabase/`,
`scripts/`, docs) and the full git-tracked file list (`git grep`, `git ls-files`, `git log -S`).

| Marker | Result |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` in code | **only** `supabase/functions/delete-account/index.ts:20` (doc comment) and `:65` (`Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")`) |
| `SUPABASE_SERVICE_ROLE_KEY` in docs | `CONTRACTS.md:5,447` and `STATE.md:5,103,115` — prose only, no values |
| `service_role` (role name) | `AUDIT_REPORT.md`, `STATE.md`, `supabase/config.jsonc` (comment), `supabase/migrations/024`, `025`, `027` (SQL comments + `comment on …` text) — no credentials |
| Private keys (`BEGIN PRIVATE KEY` / RSA / EC) | **0 hits** |
| `sb_secret_` (server secret key prefix) | **0 hits** in tracked files |
| Hardcoded admin secret / JWT literals | **0 hits** (no `eyJ…` literals anywhere) |
| `getPublicUrl` in `app/` + `src/` | **0 calls** (only the explanatory comment at `src/lib/profile.ts:21`) |
| `.env` tracked? | **no** — `.gitignore:20-22` ignores `.env` / `.env.*` and keeps `!.env.example`; `git ls-files` contains no `.env`, no `supabase/.temp/`, no `dist/`, no `.expo/` |
| Local `.env` contents | `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` only — the key is a **publishable** key (`sb_publishable_…`), the same public key already in `eas.json` preview `env` |
| `.env.example` | placeholders only (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_POSTHOG_API_KEY`, `EXPO_PUBLIC_POSTHOG_HOST`) |

**Server-side only (confirmed):** the single Edge Function `supabase/functions/delete-account/index.ts` reads the
service-role key from the hosted runtime env (`SUPABASE_SERVICE_ROLE_KEY`, with a `SUPABASE_SECRET_KEYS` fallback) and
never sends it to the client; callers are authenticated from `Authorization: Bearer <jwt>` via `auth.getUser(token)`,
the request body is ignored.

## 2. Export / bundle scan — PASS

```powershell
npx expo export --platform android --output-dir .expo-audit-tmp
# -> _expo/static/js/android/entry-ea076aadc24ded075de0f428aa12a62f.hbc (7.32 MB) + metadata.json + assets/
```

Recursive scan of **every** emitted file (bundle + metadata + assets) plus a byte-level scan of the Hermes bundle:

| Marker | Hits in bundle |
|---|---|
| `service_role` | **0** |
| `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SERVICE` | **0** |
| `c2VydmljZV9yb2xl` (base64 of `service_role`) | **0** |
| `BEGIN PRIVATE KEY` / `BEGIN RSA PRIVATE KEY` / `BEGIN EC PRIVATE KEY` | **0** |
| `sb_secret_` | 1 false positive — a Hermes string-table fragment at byte 1 017 099: `…getFeatureFlagPayloadsStateless` + `b_secret_` + `_internal_expo_router_zoom_transition_source_id-card-clip…` (no key material) |
| `sb_publishable_…` + project URL | present — **expected**: `EXPO_PUBLIC_*` is inlined by Expo at build time and is a public value |

`.expo-audit-tmp` was deleted after the scan (`Test-Path` → `False`); `git status` shows only the new `scripts/` dir.

---

## 3. RLS matrix — every user-owned table (migrations `001`–`027`) — PASS

`create table` + `enable row level security` + `create policy` were cross-checked statement by statement across all
27 migrations (70 `create policy` statements in total; no `disable row level security`, no `using (true)`, no `for all`
catch-all, no `anon` table policies).

| # | Table | Migration | RLS | Policies (role `authenticated`) |
|---|---|---|---|---|
| 1 | `profiles` | `001` | on (`001:306`) | `profiles_select/insert/update/delete_own` — `auth.uid() = user_id` (+ `profiles_guard_is_admin` trigger, `027`) |
| 2 | `home_profile` | `001` | on | 4 × own |
| 3 | `tasks` | `001` | on | 4 × own |
| 4 | `task_logs` | `001` | on | 4 × own |
| 5 | `calendar_events` | `001` | on | 4 × own |
| 6 | `budget_bills` | `001` | on | 4 × own |
| 7 | `expenses` | `001` | on | 4 × own |
| 8 | `notes` | `001` | on | 4 × own |
| 9 | `consumables` | `001` | on | 4 × own |
| 10 | `documents` | `001` | on | 4 × own |
| 11 | `emergency_card` | `001` | on | 4 × own |
| 12 | `feedback` | `007` | on (`007:24`) | select + insert own only (`007:27,33`) — no update/delete, no anon |
| 13 | `purchase_items` | `008` | on (`008:54`) | 4 × own (`008:57-81`) |
| 14 | `jobs` | `011` | on (`011:49`) | 4 × own (`011:51-74`) |
| 15 | `work_shifts` | `011` | on (`011:92`) | 4 × own, **plus** `insert`/`update` require `exists (select 1 from public.jobs j where j.id = job_id and j.user_id = auth.uid())` (`011:100-123`) |
| 16 | `purchase_lists` | `012` | on (`012:49`) | 4 × own (`012:52-75`) |
| 17 | `maintenance_requests` | `013` | on (`013:48`) | 4 × own (`013:51-74`) |
| 18 | `lease_profiles` | `013` | on (`013:101`) | 4 × own (`013:104-127`) |
| 19 | `condition_logs` | `013` | on (`013:149`) | 4 × own (`013:152-175`) |
| 20 | `notebooks` | `014` | on (`014:38`) | 4 × own (`014:41-64`) |
| 21 | `vehicles` | `014` | on (`014:100`) | 4 × own (`014:103-126`) |
| 22 | `id_cards` | `015` | on (`015:47`) | 4 × own (`015:50-73`) |
| 23 | `contacts` | `015` | on (`015:98`) | 4 × own (`015:101-124`) |
| 24 | `income_entries` | `022` | on (`022:105`) | 4 × own (`022:108-131`) |
| 25 | `support_tickets` | `023` | on (`023:47`) | select/insert own (`023:50-59`) + update own (`024:35-39`) + admin select/update (`025:151-162`); **no delete**; table-level `UPDATE` revoked, only `update (status, resolved_at, user_confirmed_at, reopen_note)` (`024:43-45`) + `update (admin_reply)` (`025:166`) granted, enforced by the `support_tickets_guard_user_updates` trigger (`024:48-110`, admin bypass `025:169-225`) |
| 26 | `support_ticket_messages` | `025` | on (`025:107`) | select = ticket owner **or** `public.is_admin()` (`025:110-120`); insert owner (`sender_role='user'`, own non-closed ticket) / insert admin (`sender_role='admin'` + `public.is_admin()`) (`025:123-145`); **no update / delete policies** |

- Schema/RLS source of truth matches `CONTRACTS.md` §"RLS & provisioning rules" — 25 `user_id`-scoped tables +
  `support_ticket_messages` (owner via `ticket_id`), all created in `001`–`025`; `026` (tax/i18n) and `027`
  (access tags) add columns/helpers only.
- `handle_new_user()` (`001:264-292`) is `security definer` with `set search_path = public` and `on conflict do nothing`;
  the client always sends `user_id` explicitly (no `default auth.uid()`).
- No `supabase.rpc(...)` calls exist in `app/` or `src/`, so no `security definer` helper is reachable from the client
  beyond `is_admin()` / `has_access_tag()` (both only read the caller's own `profiles` row).

## 4. Guard triggers on `profiles.is_admin` / `profiles.access_tags` — PASS

`profiles_guard_is_admin()` (`027:41-78`, first added in `025:32-55`) is a `BEFORE INSERT OR UPDATE` row trigger on
`public.profiles`:

- `auth.uid() is null` (service role / SQL editor) → trusted write; `is_admin := 'admin' = any(access_tags)` mirrors the tag.
- end-user `INSERT` → `is_admin := false`, `access_tags := '{}'` (cannot self-promote while creating the row).
- end-user `UPDATE` → raises `is_admin is managed by the server.` / `access_tags is managed by the server.` on any change.
- `profiles_access_tags_check` constrains values to `admin | promoter | tester` (`027:29-33`).
- `public.is_admin()` (`027:98-110`) honours `is_admin = true` **or** `'admin' = any(access_tags)`;
  `public.has_access_tag(tag)` (`027:113-125`) is reserved for the future paid-feature bypass. Both are
  `security definer` + `set search_path = public` and only ever read `auth.uid()`'s own row.

## 5. Private Storage bucket policies — PASS

| Bucket | Migration | Visibility / limits | `storage.objects` policies |
|---|---|---|---|
| `vault` | `004:9-11`, upserted by `006:14-33` | `public = false`, `file_size_limit = 20971520` (20 MB), `allowed_mime_types = {application/pdf, image/jpeg, image/png, image/webp, image/heic, image/heif}` | `vault_select_own` / `vault_insert_own` / `vault_update_own` / `vault_delete_own` (`004:13-51`) — every one requires `bucket_id = 'vault'` **and** `(storage.foldername(name))[1] = auth.uid()::text` |
| `avatars` | `005:10-18` | `public = false`, `file_size_limit = 5242880` (5 MB), `allowed_mime_types = {image/jpeg, image/png, image/webp}` | `avatars_select_own` / `avatars_insert_own` / `avatars_update_own` / `avatars_delete_own` (`005:20-58`) — `bucket_id = 'avatars'` **and** `(storage.foldername(name))[1] = auth.uid()::text` |

Path builders always emit the caller's id as the first folder (`src/lib/vaultRules.ts:58-67` documents,
`:81-91` maintenance, `:104-114` notes, `:124-134` vehicles, `:144-154` support → `<uid>/…`; avatar
`buildAvatarStoragePath` → `<uid>/avatar-<ts>.<ext>`), so User A can never produce a path that passes User B's check.
`normalizeStorageObjectPath` (`src/lib/privateImage.ts:62-90`) rejects `pending/`, `..`, foreign bucket prefixes and
non-object URLs before any `createSignedUrl`. Both uploaders use `upsert: false`, and delete/replace only ever removes
the caller's own objects (RLS-enforced). `getPublicUrl` is never used.

## 6. Signed-URL TTLs — PASS

| Object | TTL | Where |
|---|---|---|
| Vault documents, ID card scans, condition / maintenance / note / vehicle / support photos | **300 s (5 min)** | `src/lib/vaultStorage.ts:102` (`expiresIn = 300`), `src/lib/signedUrlCache.ts:88`, `src/components/ui/PrivateImage.tsx:58`, `src/lib/maintenanceEmail.ts:35`, `src/lib/supportEmail.ts:33` |
| Profile photo (`avatars`) | **3600 s (1 h)** | `src/lib/profile.ts:25` `AVATAR_SIGNED_URL_EXPIRES_IN = 3600`, used by `getAvatarSignedUrl` (`profile.ts:110-127`) and `getCachedAvatarSignedUrl` (`signedUrlCache.ts:103`) |

Cache entries expire 60 s before the URL itself (`signedUrlCache.ts:21`), failures are never cached, and
`invalidateSignedUrl` is called after upload / replace / remove / load error.

## 7. Automated 2-account RLS & Storage isolation — PENDING_ENV

- **Script:** `scripts/qa-rls-check.mjs` (ESM, Node 24, imports only the existing `@supabase/supabase-js`).
- **Status:** `PENDING_ENV`. The local `.env` only carries the project URL + the public anon key — there are no two
  disposable test accounts, and Batch C forbids creating/modifying production accounts. Nothing was written to the
  live database, so the live cross-account run is deferred until test credentials exist.
- **Verified now:** `node --check scripts/qa-rls-check.mjs` → syntax OK; `node scripts/qa-rls-check.mjs` →
  `PENDING_ENV — live 2-account RLS check not executed.` (lists the 4 missing `QA_USER_*` variables) and exits `0`.

Run once test credentials are available (URL + anon key are read from `.env` or `QA_SUPABASE_*`):

```powershell
$env:QA_USER_A_EMAIL = "qa-a@<test-project>"; $env:QA_USER_A_PASSWORD = "<password>"
$env:QA_USER_B_EMAIL = "qa-b@<test-project>"; $env:QA_USER_B_PASSWORD = "<password>"
node scripts/qa-rls-check.mjs   # exit 0 = all PASS, exit 1 = a cross-account leak
```

The script refuses to run if the supplied key is `sb_secret_…` or a JWT with `role: service_role` — every request is
made with the anon key + a signed-in user session (no service role anywhere).

**What it asserts (A = attacker, B = victim):**

| Area | Assertion |
|---|---|
| sign-in | A and B both sign in with the anon key; aborts if they are the same user id |
| `tasks` | B inserts its own row; A **cannot** SELECT / UPDATE / DELETE it (0 rows), and A **cannot** INSERT a task with `user_id = B` |
| `notes` | A cannot INSERT a note stamped with B's `user_id` |
| `work_shifts` | A cannot INSERT a shift with `user_id = A` pointing at B's `job_id` (parent-job ownership policy) |
| `profiles` | A cannot SELECT B's profile row; `select user_id` returns exactly 1 row (A's own) |
| guard trigger | A's `update profiles set is_admin = not is_admin` and an `access_tags` change both raise; the row is verified unchanged afterwards |
| Storage `vault` | B uploads `<B.uid>/qa-…png`; A cannot `createSignedUrl`, `download`, `list(B.uid)`, overwrite (`upsert`) or `remove` it, and cannot upload into `<B.uid>/…`; B's object still exists afterwards |
| Storage `avatars` | B uploads `<B.uid>/qa-…png`; A cannot sign or delete it |

**Cleanup:** every probe row (`tasks`, `notes`, `jobs`) and object (`vault`, `avatars`) is created with the
`qa-rls-check-<timestamp>` marker and deleted in a `finally` block (both clients attempt the delete, so RLS decides
ownership); both sessions are signed out locally at the end. No existing user row or object is read, updated or removed.

## 8. Issues found & fixed

**None.** No real security bug was found: the service-role key is server-side only, every user-owned table is
RLS-protected and scoped by `auth.uid()`, `profiles.is_admin` / `access_tags` are guarded server-side, and both private
buckets enforce `<uid>/…` path isolation with short-lived signed URLs. Accordingly **no application code was changed**
in this batch — only `QA_BATCH_C.md`, `scripts/qa-rls-check.mjs`, the `STATE.md` Batch C note and the tracker log.

## 9. Manual phone checklist — final sign-off

Run on the **preview / EAS internal build** (not Expo Go) with **two disposable accounts** on two phones
(A = attacker device, B = victim device). Never use the owner account for anything destructive.

**A. Data isolation (accounts A + B)**
- [ ] A and B each add a Today task, a Plan event, a Budget bill, an expense, a note, a supply and a purchase item → neither phone ever shows the other account's rows (pull-to-refresh + relaunch the app).
- [ ] A adds an ID card, a contact, a job + shift, a maintenance request, a lease and a vehicle → B's More hub badges/counts stay at zero and none of A's rows appear on B.
- [ ] Airplane-mode a write on A (e.g. toggle a task) → the error banner shows, nothing is silently lost, and a retry after reconnecting saves once.

**B. Private Storage + signed URLs**
- [ ] A uploads a Vault document (PDF + JPG/PNG), an ID card front/back scan, a maintenance photo, a note photo, a vehicle photo, a support screenshot and a profile photo → all preview correctly through signed URLs (no broken tiles, no "Retry" loops).
- [ ] In the Supabase dashboard, the object paths all start with `<A.uid>/…` (and `avatars/<A.uid>/avatar-…`); no object exists under another account's prefix.
- [ ] Wait 5+ minutes, then re-open a Vault document / ID scan → the app resolves a fresh signed URL and the file still opens (old link expired, new one works).
- [ ] Try attaching a non-allowlisted file (`.html`, `.txt`, `.zip`) to Vault → rejected by the picker/client allowlist; an oversized file (> 20 MB) shows the friendly size error.
- [ ] Replace A's profile photo → the old avatar object is removed, the new one renders immediately; sign out and back in → still renders.
- [ ] Re-authenticate to Vault / ID Cards (biometric or device passcode gate) → locks and unlocks as configured.

**C. Server-managed fields**
- [ ] No screen exposes `is_admin` / `access_tags`; A's Settings + Profile show no Admin/Promoter/Tester badge unless the account is tagged in the dashboard.
- [ ] In the dashboard SQL editor, flip A's `is_admin` → both phones refresh to the new state; the badge appears/disappears and the Support Inbox row appears only for admins.

**D. Support flow**
- [ ] A sends a support ticket with a screenshot → A sees it in Ticket Details (thread + screenshot); B sees nothing in Feedback / Support Inbox; the owner/admin account sees it in the Support Inbox.
- [ ] Admin replies and marks it resolved → A can Confirm resolved or Reopen with a note; B still cannot read the thread.

**E. Account deletion (disposable account only)**
- [ ] On the disposable account A: Settings → Account → Delete account → type `DELETE` → Delete permanently → returns to `/sign-in`; the account is gone from Supabase Auth → Users and `<A.uid>/…` objects are gone from both buckets (A's rows cascade).
- [ ] B's account and data are untouched (sign in as B afterwards and confirm everything is still there).

**F. Post-check hygiene**
- [ ] `node scripts/qa-rls-check.mjs` with the two disposable accounts → every line `PASS`, exit code `0`, probe rows/objects removed.
- [ ] `git status` clean on both repos; no `.expo-audit-tmp` left behind.

## 10. Re-run / artifacts

| Purpose | Command |
|---|---|
| Type check | `npx tsc --noEmit` → 0 errors |
| Secret scan | `git grep -n -I -E "SUPABASE_SERVICE_ROLE_KEY|service_role|sb_secret_|BEGIN (RSA|EC)? ?PRIVATE KEY" -- .` |
| Bundle scan | `npx expo export --platform android --output-dir .expo-audit-tmp` → grep the emitted `.hbc`/assets → `Remove-Item -Recurse -Force .expo-audit-tmp` |
| RLS/Storage live check | `node scripts/qa-rls-check.mjs` (needs `QA_USER_A_*` + `QA_USER_B_*`; prints `PENDING_ENV` otherwise) |

Artifacts: `QA_BATCH_C.md` (this file), `scripts/qa-rls-check.mjs`, `STATE.md` (Batch C entry), tracker `STAGES` entry.




