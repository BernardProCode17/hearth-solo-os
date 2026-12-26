# Keepwell OS — Solo OS | Contracts

> **v1.14.2 Hotfix — Expo Go Android `DocumentPicker` read + About row in the More → App card:** every `DocumentPicker.getDocumentAsync` call now runs with **`copyToCacheDirectory: false`** (`SupplyDocumentQuickForm` Vault multi-file, `IdCardFormModal` PDF scans, `contactImport` `.vcf`) so Android returns the granted `content://` URI directly instead of a `host.exp.exponent/cache/DocumentPicker/…` copy that Expo Go's `expo-file-system` refuses to read (`Missing 'READ' permission` / `isn't readable`). Native `readPickedFileBytes` (`src/lib/localFile.ts`) now tries, in order: **(a)** `fetch(uri)` → `arrayBuffer()` (non-2xx or empty body throws), **(b)** `XMLHttpRequest` with `responseType = "arraybuffer"` (2xx or status `0` + non-empty buffer), **(c)** `expo-file-system` `File(uri).bytes()`, then `expo-file-system/legacy` `copyAsync` into the app `cacheDirectory` + `File.bytes()` (copy deleted), then `readAsStringAsync(…, Base64)` + `decodeBase64Bytes`; every attempt's real reason is joined into the thrown error and logged via `devLog` in `__DEV__`. Web keeps the `fetch` + `response.ok` branch. The About Keepwell OS card is no longer rendered below the App card: the More → App card carries an **`About Keepwell OS`** row (`v{KEEPWELL_APP_VERSION} · Updates, legal & app info`, `information-circle-outline`) between **Feedback** and **Sign out** that opens the new **`/about`** root-Stack screen (`app/about.tsx`: `ScreenHeader` title "About Keepwell OS", backLabel "More" → `/more`, body = `AboutKeepwellCard` with the mark, `Keepwell OS · Solo OS`, version, one-line description, **Check for updates**, Privacy Policy + Terms of Service). No migration (`001`–`027` stay live), no new dependency. App version `1.14.2`.

> **v1.14.1 Batch C phone QA fixes + UI polish:** Vault multi-file uploads use **one `documents` row per picked file** (no migration 028 — the table stays one `storage_path` per row, `001`–`027` stay live). The Vault document picker is `multiple: true` (PDF/JPEG/PNG/WebP/HEIC/HEIF, `MAX_VAULT_DOCUMENT_FILES = 10` files per batch, 20 MB each, existing 6-MIME allowlist) plus an ImagePicker multi-select, with a removable chip list before upload and a `DocumentsContext.uploadDocuments` batch (per-file failures reported, only failed files stay in the list); one file keeps the typed title, a multi-file batch titles each row `<title> — <file name without extension>`. `sanitizeFileName(name, mimeType?)` strips spaces/parentheses/special characters while preserving the extension (`My Scan (1).PDF` → `My-Scan-1.pdf`) and falls back to a MIME-derived extension; `validateVaultFile({ mimeType, size, fileName })` infers the MIME from the file name when the provider omits it. Android reads go through a multi-strategy `readPickedFileBytes` (`file://` → `expo-file-system` `File` API; `content://` / SAF → `expo-file-system/legacy` `copyAsync` into the cache dir → `File`; last-resort `readAsStringAsync` base64 → bytes) and the real failure is surfaced in `__DEV__` logs (`src/lib/devLog.ts`) plus dev-only message detail. Local notifications: `setNotificationHandler` returns `shouldShowAlert: true`, `shouldShowBanner: true`, `shouldShowList: true`, `shouldPlaySound: true`, `shouldSetBadge: false`; Android channels are `daily-digest-v2` / `date-reminders-v2` created with `AndroidImportance.HIGH` (new IDs — Android locks a channel's importance after first creation) and `content.sound: "default"`; the Android Expo Go blanket block is removed (local notifications work in Expo Go; only push was removed in SDK 53) and `sendTestNotification(seconds = 5)` backs a **Send test notification (5s)** button in Settings → Preferences → Daily digest shown only when `__DEV__` or the signed-in profile holds the `admin` access tag. UI: `AboutKeepwellCard` moved from Settings → App settings to the **More → App** section with **no** `Email support` row (support stays in Feedback only; `SupportEmailRow` removed; sign-out stays the last row of the App card), and Docs & Help topics are now a one-line `summary` + scannable `bullets` (+ `steps` for the how-tos) with the stale "green +" copy replaced by "the + button". App version `1.14.1`.

> **v1.14.0 About Keepwell OS + OTA update check + PostHog analytics:** Settings → App settings gains a **Usage analytics** toggle (opt-out; device preference `keepwell:analytics:v1` with legacy `hearth:analytics:v1` fallback) and an **About Keepwell OS** card at the bottom (brand mark, `Keepwell OS · Solo OS`, `KEEPWELL_APP_VERSION`, one-line description, **Check for updates** via `expo-updates` with honest `unavailable` status in Expo Go / dev / web / unconfigured builds, reload prompt when an update is downloaded, and the shared Privacy Policy / Terms of Service / Email support rows). The v1.13.0 standalone `Legal & About` accordion was folded into this card. Analytics: `posthog-react-native` (5.6.2), anonymous + PII-free (`personProfiles: "never"`, no `identify()`, no autocapture, no session replay, no lifecycle events, `before_send` allowlist in `src/lib/analyticsRules.ts`), disabled in `__DEV__` and when `EXPO_PUBLIC_POSTHOG_API_KEY` is empty; optional `EXPO_PUBLIC_POSTHOG_HOST` (default `https://us.i.posthog.com`). OTA: `expo-updates ~58.0.25`, `app.json` `runtimeVersion.policy = appVersion` + `updates.url = https://u.expo.dev/80d08b8b-8841-4d22-b0a0-12514c2a88ed` (`enabled`, `ON_LOAD`, `fallbackToCacheTimeout: 0`), `eas.json` channels `production` / `preview`. No migration (001–027 stay live); app version `1.14.0`.

> **v1.13.0 Batch B (store-required flows):** in-app Account Deletion via the `delete-account` Edge Function (POST, caller authenticated from the Bearer JWT with `auth.getUser()` — a body `user_id` is never trusted; `SUPABASE_SERVICE_ROLE_KEY` server-side only; recursive `<uid>/` Storage sweep in `vault` + `avatars`; `admin.auth.admin.deleteUser(user.id)`; every table already cascades so there is **no migration 028** — 001–027 stay live) plus Privacy Policy / Terms of Service links (Settings → Legal & About and the Sign in / Onboarding footers) opening the in-app `/legal?doc=privacy|terms` screen and the live `https://keepwellos.com/privacy` / `https://keepwellos.com/terms` URLs. App version `1.13.0`.

> **v1.12.0 Keepwell OS rebrand:** display name `Keepwell OS` (subtitle `Solo OS`), URL scheme `keepwell`, iOS bundle / Android package `com.keepwellos.app`, EAS project ID unchanged (`80d08b8b-8841-4d22-b0a0-12514c2a88ed`). AsyncStorage keys moved to `keepwell:*` with a one-time fallback read of the legacy `hearth:*` keys; new support tickets use the `KW-` prefix (older `HEA-…` rows stay as stored and readable); export filenames use `keepwell-*`; internal symbols are `keepwellTokens` / `KeepwellMark` / `KeepwellSplash` / `KEEPWELL_APP_VERSION`.

## Shared Contract Rule
**Never rename tables, columns, or route names without updating this file first.**

---

## Supabase Tables (22 core tables + `feedback`, all scoped by `user_id` with RLS)

| Table | Purpose |
|-------|---------|
| `profiles` | User profile: name, email, phone, address, avatar, emergency default contact, vehicles/transport answer (`has_transport`, `transport_types`, v1.3.1), server-managed access tags (`access_tags`, v1.12.0) |
| `home_profile` | Home type, laundry setup, pets, preferences |
| `tasks` | Tasks with energy level, recurrence, due dates, completion |
| `task_logs` | Log entries for task completions |
| `calendar_events` | Calendar events (non-task) with date/time, notes |
| `budget_bills` | Recurring bills with amount, due day, category, paid status |
| `expenses` | One-off expenses with amount, category, date, note |
| `notes` | Searchable reference notes (standalone Single Notes, or filed in a notebook via `notebook_id`, v1.3.1) |
| `notebooks` | Notes → Notebooks (v1.3.1): user-created notebooks (title + optional colour) grouping notes; deleting a notebook keeps its notes as single notes (`notes.notebook_id` ON DELETE SET NULL) |
| `consumables` | Supplies/inventory items with quantity, restock threshold; optional liquid fill-level tracking (`track_fill_level`, `fill_level_pct`, v1.3.1) |
| `documents` | Vault documents: metadata, storage path, type |
| `emergency_card` | Medical/allergies, emergency contacts, pet care, entry notes |
| `purchase_items` | Buying / Purchase List (v1.1): planned & bought purchases with tax-exempt flag, estimated/actual price, optional Supply + Expense links |
| `jobs` | Work & Income Tracker (v1.2): jobs (full-time / part-time / gig / other) with pay type, rate, frequency, next payday, and editable income tax + deduction overrides |
| `work_shifts` | Work & Income Tracker (v1.2): logged days/hours worked per job (cascade delete with the job); `break_minutes` / `left_early` / `left_early_minutes` added in `012` |
| `purchase_lists` | Purchase Lists (v1.2.1): user-created lists (name + list type grocery/household/personal/large_items/other) shared by Supplies -> Purchase List and Budget -> Purchases |
| `maintenance_requests` | Renter Care (v1.3): landlord/rental repair requests with category, priority, status, room, submitted/scheduled/resolved dates, landlord contact, cost estimate |
| `lease_profiles` | Renter Care (v1.3): lease + key dates (start/end, notice days, deposit, insurance renewal, landlord contact); multiple historical leases, active lease derived from `lease_end >= today` |
| `condition_logs` | Renter Care (v1.3): Move-In / Move-Out Deposit Protector - room-by-room condition ratings, notes, optional private-vault photo path, logged date |
| `vehicles` | Vehicles (v1.3.1, gated by `profiles.has_transport`): car / bike / scooter / motorcycle with make/model, plate or serial, insurance + registration renewal dates, last/next service dates, notes |
| `id_cards` | Digital ID Cards (v1.4): wallet of personal IDs (passport / driver's licence / health card / national ID / student ID / other) with holder name, **document number masked by default in the UI**, issuing region, issue/expiry dates, and front/back scans stored ONLY as private `vault` Storage object paths |
| `contacts` | Contact Book (v1.4): people + services with relationship (family / friend / landlord / emergency / service / work / other), phone, email, address, social handles, notes, favorite flag |

---

## Schema Contract

Source of truth: `supabase/migrations/001_initial_schema.sql` ⇄ `src/types/contracts.ts` ⇄ this file.
Additive migrations: `002_seed_idempotency.sql` (seeded task title / consumable name uniqueness), `003_budget_income.sql` (`home_profile.monthly_income`), `004_vault_storage.sql` (private `vault` Storage bucket + per-user `storage.objects` RLS), `005_avatars_storage.sql` (private `avatars` Storage bucket for profile photos + per-user `storage.objects` RLS), `006_vault_mime_allowlist.sql` (strict vault MIME allowlist + explicit 20 MB cap), `007_feedback.sql` (in-app `feedback` table), `008_purchase_list.sql` (`purchase_items` table + `profiles` regional tax columns `country_code`, `region_code`, `currency_code`, `tax_inclusive`, `custom_tax_rate`, `city_label`), `009_current_funds_supplies_address.sql` (`profiles.current_funds`, `profiles.postal_code`, `consumables.last_price`), `010_profile_address_unit.sql` (`profiles.address_unit`), `011_work_tracker.sql` (`jobs`, `work_shifts` tables + strict per-user RLS), `012_v121_polish.sql` (`work_shifts.break_minutes`/`left_early`/`left_early_minutes`, `jobs.schedule_date`, new `purchase_lists` table with strict RLS, `purchase_items.list_id`/`list_name`/`planned_date` + `purchase_items_list_idx`), `013_renter_care.sql` (`maintenance_requests`, `lease_profiles`, `condition_logs` tables + strict per-user RLS), `014_v131_polish.sql` (`notebooks` table + `notes.notebook_id` FK ON DELETE SET NULL, `profiles.has_transport`/`transport_types`, `vehicles` table, `consumables.track_fill_level`/`fill_level_pct` + strict per-user RLS on the two new tables), `015_ids_and_contacts.sql` (`id_cards` + `contacts` tables with strict own-row RLS; ID scans stored only as private `vault` object paths), `016_maintenance_photos.sql` (`maintenance_requests.photo_paths`), `017_profile_preferred_name.sql` (`profiles.preferred_name`), `018_note_photos.sql` (`notes.photo_paths`), `019_batch2.sql` (`profiles.property_name`, `jobs.schedule_entries`), `020_expense_status.sql` (`expenses.status` + `expenses_user_status_idx`), `021_task_event_reminders.sql` (`tasks.reminders`, `calendar_events.reminders`), `022_batch3.sql` (`vehicles.photo_path`, structured `contacts` address columns + `contacts.social_links`, expanded `documents.doc_type` / `id_cards.card_type` CHECKs, new `income_entries` table with own-row RLS), `023_batch4.sql` (light themes + support tickets), `024_ticket_details_resolution.sql`, `025_support_ticket_messages.sql` (`profiles.is_admin` + guard trigger, `support_ticket_messages`, `is_admin()`), `026_global_tax_i18n.sql` (`profiles.tax_mode` + `profiles.language_code`), `027_access_tags.sql` (`profiles.access_tags` server-managed `admin` | `promoter` | `tester` + CHECK, `is_admin` mirror recomputed by the guard trigger, owner seeded `admin`, `has_access_tag(text)`; v1.12.0). **All migrations `001`–`027` are applied** (`npx supabase db push --remote --yes`; `npx supabase migration list --remote` shows 001–027 matching).
Every table has `id uuid PK default gen_random_uuid()`, `user_id uuid NOT NULL` (FK → `auth.users(id)` ON DELETE CASCADE),
`created_at timestamptz NOT NULL default now()`, `updated_at timestamptz NOT NULL default now()` (maintained by `set_updated_at()` trigger), and a `user_id` index (for `profiles` / `home_profile` / `emergency_card` the UNIQUE constraint on `user_id` provides it).
TS types mirror these as `*Fields` / `*Row` / `*Insert` / `*Update` in `src/types/contracts.ts`; `*Insert` requires `user_id` plus the fields listed as NOT NULL-without-default; `*Update` may patch any non-identity column.

### Enums (SQL CHECK constraints ⇄ TS unions)
- `EnergyLevel`: `low | medium | high`
- `TaskRecurrence`: `none | daily | weekly | monthly`
- `BillRecurrence`: `one_time | weekly | monthly | yearly`
- `HomeType`: `apartment | condo | house | townhouse | other`
- `LaundrySetup`: `in_unit | in_building | shared_laundromat | none`
- `WeekStart`: `sunday | monday`
- `DocumentType`: `id | lease | insurance | medical | pet | warranty | tax | other`
- `CurrencyCode`: `CAD`
- `VehicleType`: `car | bike | scooter | motorcycle | other` (migration `014_v131_polish.sql`)
- Transport types (`profiles.transport_types text[]`): `car | bike | scooter | transit | other` (optional detail; `profiles.has_transport` gates the Vehicles row)
- `IdCardType`: `passport | drivers_license | health_card | national_id | student_id | other | photo_id | tax_card | residence_permit | medicare_card | military_id | senior_card | transit_card` (migration `015`, expanded by `022_batch3.sql`; labels/order per country in `src/lib/regionalTypes.ts`)
- `DocumentType`: `id | lease | insurance | medical | pet | warranty | tax | other | passport | drivers_licence | birth_certificate | marriage_certificate | citizenship | immigration | health_card | benefits | pension | employment | education | vehicle_registration | utility_bill | bank_statement | mortgage | tenancy | council_tax` (expanded by `022_batch3.sql`)
- `ContactRelationship`: `family | friend | landlord | emergency | service | work | other` (migration `015_ids_and_contacts.sql`)
- `OtherIncomeCategory`: `freelance | benefits | gift | rental | investment | refund | other` (`income_entries.category`, migration `022_batch3.sql`)
- `ContactSocialLink`: `{ id, platform, value }` — `platform` is `instagram | facebook | x | linkedin | tiktok | website | other` (client-side, `contacts.social_links jsonb`)

### `profiles` (1 row per auth user)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL UNIQUE, FK → `auth.users(id)` ON DELETE CASCADE |
| `full_name` | `text` null |
| `preferred_name` | `text` null — greeting name from onboarding / Profile (migration `017_profile_preferred_name.sql`, v1.6.0); Today greets with `preferred_name` first token else `full_name` first token; never overwrites `full_name` (emails / PDF exports keep the full name) |
| `email` | `text` null |
| `phone` | `text` null |
| `address` | `text` null — required Street address in the structured Address form (editor validates non-empty) |
| `address_unit` | `text` null — optional Unit / apartment under the street address (migration `010`) |
| `avatar_url` | `text` null — stores the private `avatars` Storage object path (`<auth.uid()>/avatar-<timestamp>.<ext>`, migration `005_avatars_storage.sql`); screens resolve a signed URL for display (legacy `http(s)://` values still render directly) |
| `emergency_contact_name` | `text` null |
| `emergency_contact_phone` | `text` null |
| `country_code` | `text` NOT NULL default `'CA'` — future-proof market code (migration `008_purchase_list.sql`) |
| `region_code` | `text` NOT NULL default `'BC'` — province/territory code used for Buying tax presets |
| `currency_code` | `text` NOT NULL default `'CAD'` — future-proof; display stays CAD (`formatCAD`) |
| `tax_inclusive` | `boolean` NOT NULL default `false` — CA/US shelf prices are tax-exclusive |
| `custom_tax_rate` | `numeric` null — optional override as a fraction (`0.12` = 12%); CHECK 0–1 |
| `city_label` | `text` null — City from the structured Address form |
| `postal_code` | `text` null — Postal code from the Address form (migration `009`) |
| `current_funds` | `numeric(12,2)` NOT NULL default `0` — user-editable money on hand (Fund section, migration `009`); auto-adjusted on spend |
| `has_transport` | `boolean` NOT NULL default `false` — “Do you own a vehicle or transport?” onboarding answer; shows the Vehicles row in More (migration `014`) |
| `transport_types` | `text[]` NOT NULL default `'{}'` — optional transport types (car / bike / scooter / transit / other); cleared when `has_transport` is turned off (migration `014`) |
| `is_admin` | `boolean` NOT NULL default `false` — server-managed admin flag (migration `025`, v1.10.2) that unlocks the Support Inbox; mirrors the `admin` access tag (the guard trigger recomputes it on every trusted write, v1.12.0) |
| `access_tags` | `text[]` NOT NULL default `'{}'` — server-managed access tags `admin` \| `promoter` \| `tester` (migration `027_access_tags.sql`, v1.12.0), CHECK `access_tags <@ array['admin','promoter','tester']`; end users can never write `access_tags` or `is_admin` (the guard trigger raises); the owner account is seeded with `admin` (future paid-feature bypass — nothing enforces paywalls yet); `public.has_access_tag(text)` helper |

### `home_profile` (1 row per auth user)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL UNIQUE, FK → `auth.users(id)` ON DELETE CASCADE |
| `home_type` | `text` NOT NULL default `'apartment'`, CHECK `HomeType` |
| `laundry_setup` | `text` NOT NULL default `'none'`, CHECK `LaundrySetup` |
| `has_pets` | `boolean` NOT NULL default `false` |
| `pets` | `jsonb` NOT NULL default `'[]'` — `PetInfo[]` (`{ name, species, care_notes }`) |
| `quiet_hours_start` | `time` null |
| `quiet_hours_end` | `time` null |
| `default_energy` | `text` NOT NULL default `'medium'`, CHECK `EnergyLevel` |
| `currency` | `text` NOT NULL default `'CAD'`, CHECK `'CAD'` |
| `week_starts_on` | `text` NOT NULL default `'sunday'`, CHECK `WeekStart` |
| `monthly_income` | `numeric(12,2)` NOT NULL default `0`, CHECK `>= 0` (`003_budget_income.sql`) |
| `onboarding_completed` | `boolean` NOT NULL default `false` |

### `tasks`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `title` | `text` NOT NULL |
| `notes` | `text` null |
| `energy_level` | `text` NOT NULL default `'medium'`, CHECK `EnergyLevel` |
| `recurrence` | `text` NOT NULL default `'none'`, CHECK `TaskRecurrence` |
| `due_date` | `date` null |
| `due_time` | `time` null |
| `completed` | `boolean` NOT NULL default `false` |
| `completed_at` | `timestamptz` null |
| `category` | `text` null |
| `is_seeded` | `boolean` NOT NULL default `false` |

Indexes: `(user_id, due_date)`, `(user_id, completed)`; partial UNIQUE `(user_id, title)` `WHERE is_seeded` (`002_seed_idempotency.sql`) — seeded tasks are unique per user while user-created tasks may repeat titles.

### `task_logs`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `task_id` | `uuid` NOT NULL, FK → `tasks(id)` ON DELETE CASCADE |
| `completed_at` | `timestamptz` NOT NULL default `now()` |
| `energy_level` | `text` null, CHECK `EnergyLevel` |
| `note` | `text` null |

Indexes: `(user_id, task_id)`, `(user_id, completed_at desc)`.

### `calendar_events`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `title` | `text` NOT NULL |
| `notes` | `text` null |
| `starts_at` | `timestamptz` NOT NULL |
| `ends_at` | `timestamptz` null, CHECK `ends_at is null or ends_at >= starts_at` |
| `all_day` | `boolean` NOT NULL default `false` |
| `location` | `text` null |

Index: `(user_id, starts_at)`.

### `budget_bills`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | `text` NOT NULL |
| `amount` | `numeric(12,2)` NOT NULL default `0`, CHECK `>= 0` |
| `due_day` | `integer` null, CHECK `1..31` |
| `category` | `text` null |
| `recurrence` | `text` NOT NULL default `'monthly'`, CHECK `BillRecurrence` |
| `is_paid` | `boolean` NOT NULL default `false` |
| `last_paid_at` | `timestamptz` null |
| `currency` | `text` NOT NULL default `'CAD'`, CHECK `'CAD'` |
| `notes` | `text` null |

Index: `(user_id, due_day)`.

### `expenses`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `bill_id` | `uuid` null, FK → `budget_bills(id)` ON DELETE SET NULL |
| `title` | `text` NOT NULL |
| `amount` | `numeric(12,2)` NOT NULL default `0`, CHECK `>= 0` |
| `category` | `text` null |
| `spent_on` | `date` NOT NULL default `current_date` |
| `note` | `text` null |

Indexes: `(user_id, spent_on desc)`, `(bill_id)`.

### `notes`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `title` | `text` NOT NULL |
| `body` | `text` NOT NULL default `''` |
| `pinned` | `boolean` NOT NULL default `false` |
| `notebook_id` | `uuid` null, FK → `notebooks(id)` ON DELETE SET NULL — null = standalone Single Note (migration `014`) |

Indexes: `(user_id, updated_at desc)`; `notes_notebook_idx (user_id, notebook_id)`.

### `notebooks` (migration `014_v131_polish.sql`)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `title` | `text` NOT NULL, CHECK `char_length(trim(title)) > 0` |
| `color` | `text` null — colour key (`blue | green | amber | red | purple | slate`); client validates |

Index: `notebooks_user_updated_idx (user_id, updated_at desc)`. Trigger `notebooks_set_updated_at`. Note counts are derived client-side (`countNotesByNotebook`) — no stored counter column. Deleting a notebook keeps its notes (FK ON DELETE SET NULL; NotesContext mirrors it locally).

### `consumables`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | `text` NOT NULL |
| `category` | `text` null |
| `quantity` | `numeric(10,2)` NOT NULL default `0`, CHECK `>= 0` |
| `unit` | `text` null |
| `restock_threshold` | `numeric(10,2)` NOT NULL default `1`, CHECK `>= 0` |
| `last_restocked_at` | `timestamptz` null |
| `last_price` | `numeric` null, CHECK `>= 0` — last-bought unit price written by the Purchases → Supplies sync (migration `009`) |
| `track_fill_level` | `boolean` NOT NULL default `false` — optional fill-level tracking for liquids; off = no fill bar or low-level cues (migration `014`) |
| `fill_level_pct` | `integer` null, CHECK `null` or `0–100` — fill percent while `track_fill_level` is true (migration `014`) |

Indexes: `(user_id, quantity)`; UNIQUE `(user_id, name)` (`002_seed_idempotency.sql`) — one inventory row per supply name per user, keeping starter seeding duplicate-safe.

### `documents`
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `title` | `text` NOT NULL |
| `doc_type` | `text` NOT NULL default `'other'`, CHECK `DocumentType` |
| `storage_path` | `text` NOT NULL |
| `mime_type` | `text` null |
| `size_bytes` | `bigint` null, CHECK `>= 0` |
| `notes` | `text` null |

Index: `(user_id, doc_type)`. Files live in the private `vault` Storage bucket at `<auth.uid()>/<timestamp>-<sanitizedFilename>` (migration `004_vault_storage.sql`). Metadata-only rows saved without a file keep a `pending/<timestamp>` `storage_path` placeholder.

**Multi-file Vault (v1.14.1) — one `documents` row per picked file, no schema change.** `documents.storage_path` stays one Storage object per row, so a batch pick simply creates N rows (RLS, the `auth.users` cascade and the `delete-account` `<uid>/` Storage sweep already cover them — `001`–`027` stay live, no migration `028`). The Quick Create document form accepts up to `MAX_VAULT_DOCUMENT_FILES = 10` files per batch (PDF/JPEG/PNG/WebP/HEIC/HEIF, 20 MB each, `MAX_VAULT_DOCUMENT_FILES` + `VAULT_ALLOWED_MIME_TYPES` + `VAULT_MAX_BYTES` in `src/lib/vaultRules.ts`), lists them as removable chips before upload, and sends them through `DocumentsContext.uploadDocuments(inputs)` — uploads run sequentially, per-file failures are returned as `{ index, message }`, only the failed files stay in the list, and a row is only inserted after its own Storage upload succeeds (the uploaded object is removed again when the insert fails). **Titles:** one file keeps the typed document title; a multi-file batch titles each row `<title> — <file name without extension>` (`buildDocumentTitleForFile`). **Object name:** `<auth.uid()>/<timestamp>-<sanitizeFileName(fileName, mimeType)>` — spaces, parentheses and special characters collapse to `-`, the extension is kept lowercase (`My Scan (1).PDF` → `My-Scan-1.pdf`) and is MIME-derived (`pdf | jpg | png | webp | heic | heif`) when the picked name has none. `validateVaultFile({ mimeType, size, fileName })` infers the MIME from the file name when the provider omits it (still rejecting anything outside the 6-type allowlist and > 20 MB).


### `emergency_card` (1 row per auth user)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL UNIQUE, FK → `auth.users(id)` ON DELETE CASCADE |
| `blood_type` | `text` null |
| `allergies` | `text` null |
| `medical_conditions` | `text` null |
| `medications` | `text` null |
| `emergency_contacts` | `jsonb` NOT NULL default `'[]'` — `EmergencyContact[]` (`{ name, relationship, phone, is_primary }`) |
| `pet_care_notes` | `text` null |
| `entry_notes` | `text` null |

### `purchase_items` (migration `008_purchase_list.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `name` | `text` NOT NULL — non-empty (CHECK) |
| `category` | `text` NOT NULL default `'grocery'` — `grocery` / `household` / `personal` / `other` (CHECK) |
| `quantity` | `numeric` NOT NULL default `1` (CHECK > 0) |
| `unit` | `text` null (e.g. pack, kg, L) |
| `store_location` | `text` null |
| `estimated_price` | `numeric` null (per unit, ≥ 0 CHECK) |
| `actual_price` | `numeric` null (per unit, ≥ 0 CHECK) |
| `tax_exempt` | `boolean` NOT NULL default `false` (client defaults `true` for groceries) |
| `status` | `text` NOT NULL default `'planned'` — `planned` / `bought` (CHECK) |
| `notes` | `text` null |
| `linked_supply_id` | `uuid` null FK → `public.consumables(id)` ON DELETE SET NULL |
| `linked_expense_id` | `uuid` null FK → `public.expenses(id)` ON DELETE SET NULL |
| `list_id` | `uuid` null FK -> `public.purchase_lists(id)` ON DELETE SET NULL (migration `012`) |
| `created_at` / `updated_at` | `timestamptz` NOT NULL default `now()` (`set_updated_at()` trigger) |

Indexes `purchase_items_user_status_idx (user_id, status, created_at desc)` and `purchase_items_list_idx (user_id, list_id, status)`. Mirrored in `src/types/contracts.ts` (`PurchaseItemFields`/`PurchaseItemRow`/`PurchaseItemInsert`/`PurchaseItemUpdate`, registered in `TableContracts`); included in the JSON export. **Run `008_purchase_list.sql` manually in the Supabase SQL Editor (or `supabase db push`) — migrations are not applied from this repo environment.**

### `jobs` (migration `011_work_tracker.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `name` | `text` NOT NULL — non-empty (CHECK trimmed length > 0) |
| `job_type` | `text` NOT NULL default `'part_time'` — `full_time` / `part_time` / `gig` / `other` (CHECK) |
| `location` | `text` null |
| `schedule_notes` | `text` null — days / typical hours, free text |
| `pay_type` | `text` NOT NULL default `'hourly'` — `hourly` / `salary` / `per_shift` (CHECK); `salary` stores the **annual** salary |
| `pay_rate` | `numeric` NOT NULL — `>= 0` (hourly rate, annual salary, or amount per shift) |
| `pay_frequency` | `text` NOT NULL default `'biweekly'` — `weekly` / `biweekly` / `semi_monthly` / `monthly` (CHECK) |
| `next_payday` | `date` null — anchor date; advanced by `pay_frequency` for the next payday |
| `deductions_pct` | `numeric` NOT NULL default `0` — `0–100` (%) for CPP/EI/union/benefits |
| `deductions_fixed` | `numeric` NOT NULL default `0` — `>= 0` (CAD per month) |
| `income_tax_pct` | `numeric` NOT NULL default `0` — `0–100` (%), prefilled from the Profile province estimate and editable |
| `is_active` | `boolean` NOT NULL default `true` — archive instead of delete |
| `created_at` / `updated_at` | `timestamptz` NOT NULL default `now()` (`set_updated_at()` trigger) |

Index `jobs_user_active_idx (user_id, is_active, created_at desc)`.

### `work_shifts` (migration `011_work_tracker.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `job_id` | `uuid` NOT NULL references `jobs(id)` on delete cascade |
| `work_date` | `date` NOT NULL |
| `hours_worked` | `numeric` NOT NULL — `> 0 and <= 24` (CHECK) |
| `notes` | `text` null |
| `created_at` | `timestamptz` NOT NULL default `now()` |

Indexes `work_shifts_user_date_idx (user_id, work_date desc, created_at desc)` and `work_shifts_job_date_idx (job_id, work_date desc)`. Both tables are mirrored in `src/types/contracts.ts` (`JobFields`/`JobRow`/`JobInsert`/`JobUpdate`, `WorkShiftFields`/`WorkShiftRow`/`WorkShiftInsert`/`WorkShiftUpdate`, registered in `TableContracts`) and included in the JSON export. **Run `011_work_tracker.sql` manually in the Supabase SQL Editor (or `supabase db push`) — migrations are not applied from this repo environment.**

### `purchase_lists` (migration `012_v121_polish.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `name` | `text` NOT NULL — non-empty (CHECK trimmed length > 0) |
| `list_type` | `text` NOT NULL default `'grocery'` — `grocery` / `household` / `personal` / `large_items` / `other` (CHECK) |
| `notes` | `text` null |
| `created_at` / `updated_at` | `timestamptz` NOT NULL default `now()` (`set_updated_at()` trigger) |

Index `purchase_lists_user_created_idx (user_id, created_at desc)`. Mirrored in `src/types/contracts.ts` (`PurchaseListType`, `PurchaseListFields`/`PurchaseListRow`/`PurchaseListInsert`/`PurchaseListUpdate`, registered in `TableContracts`); included in the JSON export. Items link via `purchase_items.list_id` (ON DELETE SET NULL) and keep the denormalized `list_name` label. **Run `012_v121_polish.sql` manually in the Supabase SQL Editor (or `supabase db push`).**

### `maintenance_requests` (migration `013_renter_care.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `title` | `text` NOT NULL — non-empty (CHECK trimmed length > 0) |
| `category` | `text` null — `plumbing` / `electrical` / `hvac` / `appliance` / `pest` / `general` / `other` (CHECK) |
| `priority` | `text` NOT NULL default `'normal'` — `low` / `normal` / `urgent` (CHECK) |
| `status` | `text` NOT NULL default `'open'` — `open` / `in_progress` / `resolved` (CHECK) |
| `location_room` | `text` null |
| `description` | `text` null |
| `landlord_contact` | `text` null |
| `submitted_date` / `scheduled_date` / `resolved_date` | `date` null |
| `cost_estimate` | `numeric` null — `>= 0` (CHECK) |
| `created_at` / `updated_at` | `timestamptz` NOT NULL default `now()` (`set_updated_at()` trigger) |

Index `maintenance_requests_user_status_idx (user_id, status, created_at desc)`. Mirrored in `src/types/contracts.ts` (`MaintenanceRequestFields`/`Row`/`Insert`/`Update`, registered in `TableContracts`); included in the JSON export.

### `lease_profiles` (migration `013_renter_care.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `property_label` | `text` null |
| `landlord_name` / `landlord_phone` / `landlord_email` | `text` null |
| `lease_start` / `lease_end` | `date` null |
| `notice_days_before` | `integer` NOT NULL default `60` — `0-365` (CHECK); notice-to-vacate deadline = `lease_end - notice_days_before` |
| `deposit_amount` | `numeric` null — `>= 0` (CHECK) |
| `insurance_renewal_date` | `date` null |
| `notes` | `text` null |
| `created_at` / `updated_at` | `timestamptz` NOT NULL default `now()` (`set_updated_at()` trigger) |

Index `lease_profiles_user_start_idx (user_id, lease_start desc)`. Multiple historical rows are allowed; the ONE active lease is derived in `renterCareRules.selectActiveLease` (most recent lease whose `lease_end` is null or `>= today`). Mirrored in `src/types/contracts.ts` (`LeaseProfileFields`/`Row`/`Insert`/`Update`); included in the JSON export.

### `condition_logs` (migration `013_renter_care.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `lease_id` | `uuid` null FK -> `public.lease_profiles(id)` ON DELETE SET NULL |
| `log_type` | `text` NOT NULL default `'move_in'` — `move_in` / `move_out` (CHECK) |
| `room_name` | `text` NOT NULL — non-empty (CHECK trimmed length > 0) |
| `condition_rating` | `text` NOT NULL default `'good'` — `excellent` / `good` / `fair` / `damaged` (CHECK) |
| `notes` | `text` null |
| `photo_path` | `text` null — private `vault` Storage object path (`<userId>/...`), client-validated with `validateVaultFile` (6-MIME allowlist / 20 MB) and read via short-lived signed URLs |
| `logged_date` | `date` NOT NULL default `current_date` |
| `created_at` | `timestamptz` NOT NULL default `now()` |

Indexes `condition_logs_user_type_idx (user_id, log_type, logged_date desc)` and `condition_logs_lease_idx (lease_id)`. Mirrored in `src/types/contracts.ts` (`ConditionLogFields`/`Row`/`Insert`/`Update`); included in the JSON export. **Run `013_renter_care.sql` manually in the Supabase SQL Editor (or `supabase db push`) — migrations are not applied from this repo environment.**

### `vehicles` (migration `014_v131_polish.sql`)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `name` | `text` NOT NULL, CHECK `char_length(trim(name)) > 0` |
| `vehicle_type` | `text` NOT NULL default `'car'`, CHECK `car | bike | scooter | motorcycle | other` |
| `make_model` | `text` null |
| `plate_or_serial` | `text` null |
| `insurance_renewal_date` | `date` null |
| `registration_renewal_date` | `date` null |
| `last_service_date` | `date` null |
| `next_service_date` | `date` null |
| `photo_path` | `text` null — optional private `vault` Storage object path (`<uid>/vehicles/<ts>-<file>`, migration `022_batch3.sql`); upload/replace/remove cleans up the old object, previewed only via short-lived signed URLs |
| `notes` | `text` null |

Index `vehicles_user_updated_idx (user_id, updated_at desc)`. Trigger `vehicles_set_updated_at`. Mirrored in `src/types/contracts.ts` (`VehicleType` + `VehicleFields`/`Row`/`Insert`/`Update`, registered in `TableContracts`); included in the JSON export. Reachable from More only when `profiles.has_transport` is true. Type labels (v1.9.0): Car / truck, Bike / e-bike, E-scooter / moped, Motorcycle, Other — `getVehicleTypeFieldConfig` requires make/model + plate + insurance renewal for `car` and `motorcycle` only. **Migrations `014` and `022` are applied (`supabase db push --remote --yes`).**

### `id_cards` (migration `015_ids_and_contacts.sql`)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `card_type` | `text` NOT NULL, CHECK `passport | drivers_license | health_card | national_id | student_id | other` |
| `label` | `text` NOT NULL, CHECK `char_length(trim(label)) > 0` |
| `holder_name` | `text` null |
| `document_number` | `text` null — stored in the row, **masked by default in the UI** (tap-to-reveal eye toggle; `getDocumentNumberDisplay`) |
| `issuing_region` | `text` null |
| `issue_date` / `expiry_date` | `date` null — expiry ≥ issue validated client-side; 90-day expiry warning |
| `front_photo_path` / `back_photo_path` | `text` null — private `vault` Storage object paths (`<auth.uid()>/…`, 6-MIME / 20 MB allowlist from `004`/`006`); previewed only via short-lived `createSignedUrl` (never `getPublicUrl`) |
| `notes` | `text` null |

Indexes `id_cards_user_updated_idx (user_id, updated_at desc)` and `id_cards_user_expiry_idx (user_id, expiry_date)`. Trigger `id_cards_set_updated_at`. Strict own-row RLS (select/insert/update/delete with `auth.uid() = user_id`). Mirrored in `src/types/contracts.ts` (`IdCardType` + `IdCardFields`/`Row`/`Insert`/`Update`, registered in `TableContracts`); included in the JSON export (scan paths exported as metadata only). **Run `015_ids_and_contacts.sql` manually in the Supabase SQL Editor (or `supabase db push`).**

### `contacts` (migration `015_ids_and_contacts.sql`)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `full_name` | `text` NOT NULL, CHECK `char_length(trim(full_name)) > 0` |
| `relationship` | `text` NOT NULL default `'other'`, CHECK `family | friend | landlord | emergency | service | work | other` |
| `phone` / `email` | `text` null — client validates email format + light phone format when set |
| `address` | `text` null — street line (structured parts below, migration `022_batch3.sql`) |
| `address_unit` / `city` / `region` / `postal_code` / `country_code` | `text` null — structured address (v1.9.0); `country_code` is validated against `COUNTRY_OPTIONS` |
| `social_handles` | `text` null — legacy single-text handles (kept, never overwritten) |
| `social_links` | `jsonb` NOT NULL default `'[]'` — `ContactSocialLink[]` (`{ id, platform, value }`, max 8, migration `022_batch3.sql`) |
| `notes` | `text` null |
| `is_favorite` | `boolean` NOT NULL default `false` — favorites pinned first in Contacts |

Index `contacts_user_name_idx (user_id, full_name)`. Trigger `contacts_set_updated_at`. Strict own-row RLS. Mirrored in `src/types/contracts.ts` (`ContactRelationship` + `ContactFields`/`Row`/`Insert`/`Update`, registered in `TableContracts`); included in the JSON export. **Migrations `015` and `022` are applied (`supabase db push --remote --yes`).**

### `income_entries` (migration `022_batch3.sql`)
| Column | Type & constraints |
|---|---|
| `user_id` | `uuid` NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `label` | `text` NOT NULL, CHECK `char_length(trim(label)) > 0` |
| `category` | `text` NOT NULL default `'other'`, CHECK `freelance | benefits | gift | rental | investment | refund | other` |
| `amount` | `numeric(12,2)` NOT NULL default `0`, CHECK `amount >= 0` |
| `received_on` | `date` NOT NULL default `current_date` (client always sends an explicit date) |
| `notes` | `text` null |

Index `income_entries_user_date_idx (user_id, received_on desc)`. Trigger `income_entries_set_updated_at`. Strict own-row RLS (`income_entries_select_own` / `insert_own` / `update_own` / `delete_own`). Other / jobless income (v1.9.0) — CRUD in `src/lib/incomeEntries.ts`, `WorkContext` loads it with jobs + shifts, and Budget → ExIn folds it into income. Included in the JSON/CSV exports. **Applied via `db push --remote --yes` (001–022 live).**

### `feedback` (migration `007_feedback.sql`)

| Column | Type |
|---|---|
| `id` | `uuid` PK default `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL references `auth.users(id)` on delete cascade |
| `category` | `text` null — `Bug` / `Idea` / `Polish` / `Other` when set (CHECK) |
| `message` | `text` NOT NULL — non-empty (CHECK trimmed length > 0) |
| `app_version` | `text` null |
| `created_at` | `timestamptz` NOT NULL default `now()` |

Index `feedback_user_created_idx (user_id, created_at desc)`. Mirrored in `src/types/contracts.ts` (`FeedbackFields`/`FeedbackRow`/`FeedbackInsert`/`FeedbackUpdate`, registered in `TableContracts`). Not included in the 11-table JSON export. **Run `007_feedback.sql` manually in the Supabase SQL Editor (or `supabase db push`) — migrations are not applied from this repo environment.**

### RLS & provisioning rules
- RLS is **enabled on all 22 core tables** (including `purchase_items`, `purchase_lists`, `jobs`, `work_shifts`, `maintenance_requests`, `lease_profiles`, `condition_logs`, `notebooks`, `vehicles`, `id_cards`, and `contacts` with the standard `<table>_select_own` / `_insert_own` / `_update_own` / `_delete_own` policies; `work_shifts` insert/update additionally require `exists (select 1 from public.jobs j where j.id = job_id and j.user_id = auth.uid())` so a shift can never reference another user's job) plus `feedback` (`feedback_insert_own` insert + `feedback_select_own` select for role `authenticated` with `auth.uid() = user_id`; no update/delete/anon policies, so cross-user and public reads are impossible).
- Policy set per table (role `authenticated`): `*_select_own` (`using auth.uid() = user_id`), `*_insert_own` (`with check auth.uid() = user_id`), `*_update_own` (`using` + `with check auth.uid() = user_id`), `*_delete_own` (`using auth.uid() = user_id`).
- `handle_new_user()` trigger on `auth.users` insert auto-inserts one `profiles`, `home_profile`, and `emergency_card` row (`security definer`, `on conflict (user_id) do nothing`).
- Client must still always send `user_id` on insert (no `default auth.uid()` in schema).
- **Storage RLS (`004_vault_storage.sql`, `006_vault_mime_allowlist.sql`)**: private bucket `vault` (`public = false`, 20 MB file size limit). `storage.objects` policies for role `authenticated` (`vault_select_own`, `vault_insert_own`, `vault_update_own`, `vault_delete_own`) all require `bucket_id = 'vault'` and `(storage.foldername(name))[1] = auth.uid()::text` — every object path must start with the owner's user id folder (`buildVaultStoragePath` guarantees this). `006` upserts the bucket with an explicit `file_size_limit = 20971520` and a strict `allowed_mime_types` allowlist matching `VAULT_ALLOWED_MIME_TYPES` in `src/lib/vaultRules.ts`: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif` (no HTML/SVG/JS/executable, no text/Office/ZIP, no `application/octet-stream`); the file picker in `SupplyDocumentQuickForm` requests the same MIME list. Verification after applying `004` + `006`: sign in as user A, upload/list/delete under `${A}/…`; confirm user B cannot select/delete A's object and that a non-allowlisted MIME (e.g. `text/html`) is rejected by Storage. **Run `006` manually in the Supabase SQL Editor (or `supabase db push`) — migrations are not applied from this repo environment.**
- **Avatar Storage RLS (`005_avatars_storage.sql`)**: private bucket `avatars` (`public = false`, 5 MB file size limit, `allowed_mime_types = {image/jpeg,image/png,image/webp}`). `storage.objects` policies `avatars_select_own`, `avatars_insert_own`, `avatars_update_own`, `avatars_delete_own` repeat the per-user folder rule (`bucket_id = 'avatars'` and `(storage.foldername(name))[1] = auth.uid()::text`). Every avatar path is `<auth.uid()>/avatar-<timestamp>.<ext>` (`buildAvatarStoragePath`). Verification after applying `005`: sign in as user A, choose a JPG/PNG/WebP photo, Save Changes, confirm the image renders via signed URL; user B cannot read/write A's folder.

- **Account deletion (`supabase/functions/delete-account/index.ts`, v1.13.0):** the only Edge Function. `POST` only (`OPTIONS` → 204 preflight) with CORS `*`. Authenticates the caller from `Authorization: Bearer <jwt>` via `caller.auth.getUser(token)`; the body is never read. Server-side `SUPABASE_SERVICE_ROLE_KEY` (never in app code) drives a recursive Storage sweep under `<user.id>/` for `vault` (documents + `maintenance/`, `notes/`, `vehicles/`, `support/`) and `avatars`, then `admin.auth.admin.deleteUser(user.id)`. DB cleanup relies on the existing `auth.users` cascades: all 25 `user_id` tables are `on delete cascade` and `support_ticket_messages` cascades via its ticket (`sender_id` `on delete set null`). Responses: `200 { ok: true }`; JSON errors `method_not_allowed` (405), `missing_authorization` / `unauthorized` (401), `server_misconfigured` / `storage_cleanup_failed` / `delete_user_failed` / `unknown` (500). A Storage failure aborts BEFORE the auth user is deleted. Client: `src/lib/accountDeletion.ts` (`requestAccountDeletion`, `clearKeepwellLocalKeys`) + `AuthContext.deleteAccount()` (clears `keepwell:*` + legacy `hearth:*` keys, then `signOut({ scope: "local" })`).

---

## Navigation Routes

Route paths are part of this contract — do not rename without updating screens, back links, and this file.

### Bottom Tab Routes (5) — `app/(tabs)/`
1. `Today` (`/today`) — Today screen; top-right Settings gear → `/settings`
2. `Plan` (`/plan`) — Plan (Tasks / Calendar views)
3. `QuickCreate` (`/create` stub → opens `/quick-create`) — centered big blue + in the tab bar; on **Today** it opens the full Quick Create menu (all categories, `suggest`/`mode` only); on other tabs it opens the matching create form directly (`suggest`/`mode`/`action` params, `app/quick-create.tsx` → `QuickCreateSheet`); `action` opens the matching form directly
4. `Budget` (`/budget`) — Budget screen with a 3-button segmented switcher at the top: **Fund** (Current Funds − Planned Spend = Projected Leftover + Upcoming bills), **ExIn** (Income & Expense view + recent expenses), **Purchases** (Purchase List). Route params `?section=purchases&add=<token>` (from Quick Create → Planned purchase; legacy `buying`/`budget`/`expenses` aliases accepted) switch to Purchases and open the Add modal directly. All three live inside this tab — no separate route or bottom tab.
5. `More` (`/more`) — More hub (#11) with live Work (`N active` jobs badge → `/work`), Maintenance (`N open` badge → `/maintenance`), Lease & Condition Log (`Nd left` badge when an active lease exists → `/lease`), **Vehicles** (v1.3.1 — row shown only when `profiles.has_transport` is true; `N due` warning badge → `/vehicles`), Supplies/Notes/Vault badges, **ID Cards** (v1.4 — `N expiring` warning badge for expired / ≤90-day cards → `/ids`) and **Contacts** (v1.4 — contact count badge → `/contacts`), then **Settings** and **Profile** rows at the bottom of the list for quick access (Settings → `/settings`, Profile → `/settings/profile`). Sign out is the last row of the App card (v1.5.3: `MoreSignOutButton` labelled row "Sign out / Sign out of this device", `log-out-outline`, hidden when signed out) with a brief in-app confirmation before `signOut()` → `/sign-in`; top-right Settings gear still → `/settings`. **v1.14.2:** the App card rows are Settings, Profile, Docs & Help, Feedback, **About Keepwell OS** (`v{KEEPWELL_APP_VERSION} · Updates, legal & app info`, `information-circle-outline`), then Sign out; the About row opens the **`/about`** screen (no About card is rendered below the App card, and the Settings → App settings screen does not show it either).

### Stack Routes (16) — root Stack, outside `(tabs)` so the bottom tab bar is hidden
- `SignIn` (`/sign-in`) — auth gate (email sign-in / create account via `AuthContext`); not a feature screen; `__DEV__` builds show a "Preview onboarding" link to `/onboarding`
- `Onboarding` (`/onboarding`) — Onboarding Home Setup (v1.6.0): 5-step wizard — 1) **You** (preferred name → `profiles.preferred_name`, city + province → auto-tax preset, home type) · 2) **Home, pets & transport** (laundry, pets, vehicles & transport → `profiles.has_transport` / `transport_types`) · 3) **Money basics** (monthly take-home income, Current Funds, ONE recurring bill → `budget_bills` monthly, no "Pay rent" task seeded) · 4) **Rhythm & reminders** (morning reminder ON by default → OS permission prompt on finish + quiet hours; "Skip for now — use defaults") · 5) **Almost done** (summary + optional deep-links **Add a job** → `/work?log=1`, **Add your lease** → `/lease`, then **Enter Today**). Persists `home_profile` + `profiles` (+ bill), seeds starter data, routes to `/today` (or the deep-link target). `?replay=1` (from Settings **Replay onboarding**) prefills existing answers (preferred name from `preferred_name` else full name, income/funds, transport, reminder hour + enabled, quiet hours), shows Cancel → Settings, and finishes with `{ seed: false }` and no bill insert.
- `Supplies` (`/supplies`, v1.2.1) — Supplies screen (#4) with a 2-button `SegmentedControl`: **Inventory** | **Purchase List**. **Inventory**: every item the household owns (restock +1 tap, consume -1, low/out badges, edit pencil), a prominent **+ Add item** pill opening `SupplyItemFormModal` (name, category chips Grocery/Household/Personal/Other/None, quantity + unit, **low-stock alert toggle** + restock threshold, last-bought price, last-bought date via `CalendarDateField`, **Track fill level toggle** (v1.3.1, liquids only, default off) → preset chips Full/75%/Half/25%/Empty + whole-percent `Fill level (%)` field + live preview bar, edit + two-step delete); **Purchase List**: `PurchaseListSection` listing user-created Purchase Lists (name, type badge, planned/bought counts, est. total) with **+ New list** (`PurchaseListFormModal`: name, list type Grocery/Household/Personal/Large items/Other, notes); opening a list shows its items + subtotal/tax/list total and an **Add item to list** button that opens `PurchaseItemFormModal` with `defaultListId` + a category default from the list type (category stays fully editable); items can be edited / marked bought (Mark bought -> Expense + Supplies sync + History) / deleted; edit + delete list (items keep `list_name`). Top-left `< More` back link -> `/more`; header `+` -> Quick Create; Pull-to-refresh refreshes consumables + purchases.
- `Vault` (`/vault`) — Vault screen (#5): private Storage documents with search, add (bottom-center Context Button `+` → Quick Create Document mode), signed-URL Open, two-step Delete; top-left `< More` back link → `/more`. **Multi-file (v1.14.1):** the add form has **Choose files** (`expo-document-picker`, `multiple: true`, 6-MIME filter, `copyToCacheDirectory: false` (v1.14.2 — Expo Go cannot read the cache copy; the granted `content://` URI is read via `fetch`)) and **Choose photos** (`expo-image-picker` multi-select), lists every pick as a removable chip (name + size + ✕, up to 10 files) and saves the whole list at once (**Upload N documents**) — one `documents` row per file, titled `<title> — <file name>` for a batch and the typed title for a single file.
- `Safety` (`/safety`) — Safety & ICE Card (#6): medical/allergies, emergency contacts synced with the Profile default contact, pet care (shown only when `home_profile.has_pets` is true), entry notes, offline PDF export; top-left `< More` back link → `/more`
- `Notes` (`/notes`) — Notes screen (#10, v1.3.1 Single Notes + Notebooks): searchable notes, inline edit/pin/delete, `+ New`; top-left `< More` back link → `/more`. **Notebooks**: header row **Notebooks** with wrap chips (colour dot + title + note count, tap to open a notebook, tap again / **All notes** to clear) + **New notebook** → `NotebookFormModal` (name*, colour chips Blue/Green/Amber/Red/Purple/Slate, two-step Delete with “notes become single notes”); a selected notebook shows its notes with **Add note** (`/quick-create?suggest=note&action=note&notebook=<id>` preselects the notebook) + an **Edit notebook** pencil; otherwise the **Single Notes** section lists notes with no notebook (unknown/deleted notebook ids fall back here); search stays a flat list across all notes with notebook badges (`NoteCard` notebook pill); `NoteEditorCard` + `NoteQuickForm` (`NotebookPickerChips`: Single note + each notebook) move notes between notebooks and Single Notes via `notes.notebook_id`
- `Work` (`/work`) — Work & Income Tracker (#14, v1.2): `< More` back link → `/more`; summary header across ALL active jobs (**Next payday** = soonest upcoming + per-job breakdown using `getNextPayday`; **This month** = total PAID hours [hours worked minus unpaid break / early-leave minutes], Gross income, Deductions & taxes with income tax / % / fixed breakdown, Estimated net take-home, per-job rows); **Jobs** list (Active + Archived groups; job cards with type, pay summary, next payday, this-month net, tax/deduction line; **Edit** / **Archive** / **Restore**; **Add job**); `JobFormModal` (name, job type, location, schedule notes, pay type, pay rate, pay frequency, **next payday + next scheduled/reminder date via `CalendarDateField`** [calendar modal picker, no raw YYYY-MM-DD typing], **income tax % prefilled from the Profile province estimate** with a "Use N%" reset, deductions %, fixed deductions, Active toggle); **Shifts** list (latest 12, tap to edit; shows paid hours + `break` / `left early` markers) + `LogShiftModal` (job picker, **work date via `CalendarDateField`**, hours worked, **unpaid break chips None/15/30/60 + custom minutes**, **Left early toggle + optional early-leave minutes**, live paid-hours preview, optional notes, Delete when editing); pull-to-refresh; `?log=1` (from Budget → ExIn) auto-opens the Log Shift modal (or Add job when no active jobs exist)
- `Maintenance` (`/maintenance`, v1.3) — Maintenance (#15): `< More` back link -> `/more`, header-right **Lease & Log** pill + top card link to `/lease`; summary pills **Open / In Progress / Resolved** with live counts (tap to filter, tap again / Show all to clear); request cards (title, status/priority/category badges, room, description, Submitted/Scheduled/Resolved date row, landlord contact, est. cost); **New request** / pencil -> `MaintenanceRequestFormModal` (title*, category chips incl. None, priority, status, room, description, landlord contact, `CalendarDateField` for submitted/scheduled/resolved dates, cost estimate, two-step delete); pull-to-refresh.
- `Lease` (`/lease`, v1.3) — Lease & Condition Log (#16): `< More` back link -> `/more`; **Lease & key dates** card for the active lease (days left on lease, notice-to-vacate deadline + days-left label, insurance renewal countdown, deposit, landlord contact with tap-to-call / tap-to-email) or Add lease empty state; `LeaseFormModal` (property label, landlord name/phone/email, `CalendarDateField` lease start/end + insurance renewal, notice days 0-365 default 60, deposit, notes, two-step delete); Lease history cards for non-active leases; **Condition log** with `SegmentedControl` `Move-In (n)` | `Move-Out (n)`, **Add room** -> `ConditionLogFormModal` (log type, room*, condition rating Excellent/Good/Fair/Damaged, `CalendarDateField` logged date, notes, optional photo picked via `expo-image-picker`, validated with `validateVaultFile`, uploaded to the private `vault` bucket on save, previewed with `ConditionPhotoThumb` via short-lived signed URL, replace/remove photo, two-step delete); room-grouped cards with rating badge + notes + dated photo; **Export Report (PDF / Share)** -> `buildConditionReportHtml` -> `exportHtmlToPdf`.
- `Vehicles` (`/vehicles`, v1.3.1) — Vehicles (#17, gated by `profiles.has_transport`): `< More` back link -> `/more`, header-right **Add** pill; **Key-date reminders** card (three soonest insurance / registration / next-service reminders across vehicles with `Overdue`/`Today`/`Tomorrow`/`In N days` / `N days overdue` badges + `N due` warning or `On track` success badge); **Your vehicles** list (cards with name, type badge, make/model, plate/serial, Insurance renewal + Registration renewal + Next service rows with date + countdown colouring [overdue error, ≤30d warning], Last service date, notes, pencil -> `VehicleFormModal`); `VehicleFormModal` (name*, type chips Car/Bike/Scooter/Motorcycle/Other, make & model, plate or serial, `CalendarDateField` insurance renewal + registration renewal + last service + next service, notes, two-step delete); hidden-from-More hint card when `has_transport` is off; pull-to-refresh.
- `ID Cards` (`/ids`, v1.4) — ID Cards (#18): `< More` back link -> `/more`, header-right **Add** pill; privacy banner (“Numbers stay masked until you tap the eye…”); **Expiry watch** card (cards expired or expiring ≤90 days with `Expired` error / `Expiring soon` warning badges + day labels, soonest first); **Wallet** of `IdCardTile`s (wallet-style card: type icon + type badge + expiry badge, label, holder name, issuing region, **masked document number** `•••••4567` with an eye/eye-off reveal toggle, Expiry/Issued rows with countdown colouring, front/back private-Vault thumbs `IdPhotoThumb` [signed URL only; PDF paths render a “Private PDF” chip] hidden behind the reveal gate until the eye is tapped, tap a thumb to expand in-app, notes, pencil -> `IdCardFormModal`); reveal state is local to each tile so leaving/refreshing re-masks; `IdCardFormModal` (label*, ID type chips, holder name, document number, issuing region, `CalendarDateField` issue + expiry [expiry ≥ issue], notes, **Front/Back scans** via `expo-image-picker` or PDF via `expo-document-picker` → `validateVaultFile` [6-MIME / 20 MB] → `uploadVaultFile` to the private `vault` bucket on save → `front_photo_path`/`back_photo_path`, replace/remove, two-step delete “card and its private Vault scans will be removed”); deleting removes the DB row first, then best-effort removes both Vault objects; empty state + pull-to-refresh.
- `Contacts` (`/contacts`, v1.4) — Contacts (#19): `< More` back link -> `/more`, header-right **Add** pill; search field (clear button) + relationship filter pills with counts (`All (n)` + Family / Friend / Landlord / Emergency / Service / Work / Other, shown when they have contacts or are selected); result count; `ContactCard` list with **favorites pinned first** (star toggle → `updateContact({ is_favorite })`, primary border when favorited): initials avatar, name + relationship badge, tap-to-call pill (`tel:` → `Linking.openURL`), tap-to-email pill (`mailto:`), address, social handles, notes, pencil -> `ContactFormModal` (full name*, relationship chips, phone, email, address, social handles, notes, **Favorite** toggle, two-step delete); empty states (“No contacts yet” + Add contact / “No contacts match” + Clear filters); pull-to-refresh.
- `Settings` (`/settings`) — Settings screen (#12) on the root Stack (bottom tab bar hidden); top-left `< Back` arrow returns to the previous screen (Today or More, fallback `/today`); Profile card → `/settings/profile`; Home Setup card (home type, laundry setup, pets toggle — immediate persist via `OnboardingContext.updateHomeProfile`); Preferences card (Quiet Hours editor + Save, Daily digest toggle, Default Energy, fixed CAD currency row, Start of Week); Data & Safety card (Export all data JSON + Safety/Vault links); Cloud Sync card (signed-in email + **Sync now** refreshing all data contexts including Work); Sign Out card (two-step confirm, `signOut()` then `/sign-in`)
- `Profile` (`/settings/profile`) — Profile sub-page (#13) on the root Stack (bottom tab bar hidden), `< Settings` back link → `/settings`; photo picker/upload (`expo-image-picker` → private `avatars` bucket, remove/replace with best-effort old-object cleanup), contact fields (full name, email, phone, address), Emergency default contact (name + phone, both-or-neither validation, synced with Safety & ICE Card via `SafetyContext.saveProfile`), Pet care toggle (“I have pets” → `home_profile.has_pets`), **Vehicles & transport** card (v1.3.1 — “I own a vehicle or transport” toggle + multi-select transport-type chips Car/Bike/Scooter/Transit pass/Other; immediate persist via `saveProfile(buildTransportSettingsPayload(...))` → `profiles.has_transport` / `transport_types`; turning it off clears stored types and hides the Vehicles row in More), a clean **Address** card (Street **required** → `profiles.address`, Unit optional -> `profiles.address_unit`, City → `profiles.city_label`, Province/Territory **dropdown** (`src/components/settings/DropdownField.tsx`, Modal list, full province/territory names only — `option.name`, e.g. British Columbia, no tax rate shown) built from `getRegionOptions("CA")` → `profiles.region_code` — changing it instantly updates the active tax preset across Purchases/ExIn/future Work, Postal code → `profiles.postal_code`, Country read-only “Canada”), a read-only **Tax** summary card (detected province name + tax breakdown from `getRegionPreset`, or “Custom override — x%”; `Advanced` collapsible hides the optional Custom tax rate % override + Prices include tax toggle), **Save Changes** with spinner/notice/inline errors, and a **collapsible Feedback card** (collapsed by default; topic chips + message → in-app `insert` into `public.feedback` via `src/lib/feedback.ts` with sending/success/error states; no mailto, no email address, no local storage)

- `Legal` (`/legal?doc=privacy|terms`, v1.13.0) — in-app readable Privacy Policy / Terms of Service summary (defaults to privacy) from `src/lib/legalContent.ts`, with a back link via `goBackOr("/sign-in")` and an **Open in browser** button for `https://keepwellos.com/privacy` / `https://keepwellos.com/terms` (`WebBrowser.openBrowserAsync` → `Linking.openURL` fallback). Contact sections render `contactEmail` as a tappable `mailto:` link on its own line (never wraps mid-domain, v1.14.0). Reached from Settings → App settings → About Keepwell OS (v1.14.0; the standalone Legal & About accordion was folded in) and the `LegalFooterLinks` footers on Sign in / Onboarding. `/feedback?tab=support` (v1.14.0) opens Feedback straight on the Email support tab. **v1.14.1:** the About Keepwell OS card moved from Settings → App settings to the **More → App** section (`src/components/more/AboutKeepwellCard.tsx`: brand mark, `Keepwell OS · Solo OS`, `vKEEPWELL_APP_VERSION`, one-line description, **Check for updates**, Privacy Policy + Terms of Service rows) and **no longer carries an Email support row** — support stays solely inside Feedback (`SupportEmailRow` removed from `LegalLinksSection.tsx`). **v1.14.2:** the card is now the body of the **`/about`** screen, opened from the More → App `About Keepwell OS` row.
- `About` (`/about`, v1.14.2) — the About Keepwell OS screen (`app/about.tsx`): `ScreenHeader` title "About Keepwell OS" with backLabel "More" → `goBackOr("/more")`, body = `AboutKeepwellCard` (`src/components/more/AboutKeepwellCard.tsx`) — brand mark, `Keepwell OS · Solo OS`, `vKEEPWELL_APP_VERSION`, one-line description, **Check for updates** (OTA statuses + reload prompt), Privacy Policy + Terms of Service rows (`LegalLinksRows`), no Email support row. Reached from the More → App `About Keepwell OS` row.
- `/` is the app gate (`app/index.tsx` + `src/context/OnboardingContext.tsx`): signed-out → `/sign-in`; signed-in with no `home_profile` row or `onboarding_completed = false` → `/onboarding`; signed-in and complete → `/today`; gate query errors show a retry state instead of falling back silently. `(tabs)/_layout.tsx` repeats the guard (`incomplete` → `/onboarding`, `signed-out` → `/sign-in` outside `__DEV__`) so restarts/deep links on `/today` cannot bypass onboarding. Back links use `router.back()` when history exists and fall back to a sensible route when deep-linked (`src/lib/navigation.ts`).

---

## Client & Auth Contracts

### Supabase client — `src/lib/supabase.ts`
- Single shared client: `export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, ...)`
- Auth options: `storage: AsyncStorage`, `autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: false`
- `AppState` listener toggles `startAutoRefresh()` / `stopAutoRefresh()` on foreground/background.
- Imports `react-native-url-polyfill/auto` first; consumers always import `supabase` from `@/lib/supabase`.
- Env vars (`.env`, template `.env.example`, read in `src/lib/env.ts`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Missing vars throw at module load.
- Typed schema: `Database` in `src/types/database.ts`, built from `TableContracts` in `src/types/contracts.ts`.

### Auth — `src/context/AuthContext.tsx`
- `AuthProvider` wraps the app in `app/_layout.tsx`; `useAuth()` throws outside the provider.
- `AuthContextValue`:
  - `session: Session | null`
  - `user: User | null` (`session?.user ?? null`)
  - `initializing: boolean` (true until persisted session restored)
  - `signInWithEmail(email, password): Promise<AuthError | null>`
  - `signUpWithEmail(email, password): Promise<AuthError | null>`
  - `signOut(): Promise<AuthError | null>`
  - `resetPassword(email): Promise<AuthError | null>`
- All auth methods resolve to the Supabase `AuthError` on failure, `null` on success; screens never import Supabase auth directly.

### Onboarding & starter seeder — `src/lib/onboarding.ts` + `src/lib/onboardingSeedPlan.ts`
- `completeOnboarding(userId, selection, preferences?, options?)` upserts `home_profile` on `user_id` (`home_type`, `laundry_setup`, `has_pets`, `pets`, plus optional `monthly_income`, `quiet_hours_start`, `quiet_hours_end` from the validated `OnboardingPreferencesPayload` in `src/lib/onboardingRules.ts` — default energy and week start are not asked in onboarding), runs the starter seeder unless `options.seed === false` (replay mode), then sets `onboarding_completed = true` last and verifies the updated row returned `onboarding_completed = true` (failed seeds stay re-runnable). `options.transport` (`OnboardingTransportPayload`: `has_transport` + normalized `transport_types`, types optional and cleared when off; validated by `validateOnboardingTransportDraft` / prefilled by `buildOnboardingTransportDraft`) updates `profiles.has_transport` / `transport_types` and verifies the row; `options.profilePatch` (`OnboardingProfilePatch`: `preferred_name`, `city_label`, `region_code`, `country_code`, `current_funds` — never `full_name`) is written in the same row-verified `profiles` update; `options.bill` (`{ name, amount, due_day }`, validated by `validateOnboardingMoneyDraft`) inserts one monthly `budget_bills` row via `createBill` unless a bill with the same name (case-insensitive) already exists; `ONBOARDING_TOTAL_STEPS = 5`.
- `updateHomeProfile(userId, patch)` validates a `HomePreferencesPatch` (`home_type`, `laundry_setup`, `has_pets`, `quiet_hours_start`, `quiet_hours_end`, `default_energy`, `week_starts_on`) through `buildHomeProfilePatch` (`src/lib/settingsRules.ts`), updates `home_profile`, and returns the verified row. `updateHasPets(userId, hasPets)` remains as a thin wrapper over it for the Profile pet-care toggle (gates Safety/ICE pet care + PDF export).
- `OnboardingProvider` / `useOnboarding()` also exposes `updateHomeProfile(patch)` and `updateHasPets(enabled)`, replacing shared `profile` state on success so Calendar week start, Quick Create task default energy, Safety pet-care gating, and Settings update immediately.
- `buildStarterSeedPlan(selection)` is pure and builds the starter tasks (`is_seeded = true`, `category` set, `due_date` offset from onboarding day) and `consumables` matching home type, laundry setup, and pet species; plans are deduped by normalized title/name.
- Seeding is idempotent: each run reads existing seeded task titles (`is_seeded = true`) and consumable names, inserts only the diff via `computeMissingStarterRows`, and re-diffs on a `23505` duplicate conflict. Migration `002_seed_idempotency.sql` backs this at the DB level (partial unique seeded task title, unique consumable name per user).
- Gate — `OnboardingProvider` / `useOnboarding()` (`src/context/OnboardingContext.tsx`) wraps `fetchHomeProfile(user.id)` and exposes `status: loading | signed-out | incomplete | complete | error`, `profile`, `errorMessage`, `refresh()`, `markCompleted()`, `updateHasPets(enabled)` (persists via the lib helper and replaces shared `profile` state so all consumers re-render). `incomplete` covers both a missing `home_profile` row and `onboarding_completed = false`.
- Routing — `app/index.tsx`: signed-out → `/sign-in`, `incomplete` → `/onboarding`, `complete` → `/today`, `error` → retry UI with a "Continue to Today" fallback. `app/(tabs)/_layout.tsx`: `incomplete` → `/onboarding`, `signed-out` → `/sign-in` (except `__DEV__`).
- Auth gate — `app/sign-in.tsx` uses `useAuth().signInWithEmail` / `signUpWithEmail`; after sign-in the root gate decides onboarding vs Today. `__DEV__` only: "Preview onboarding" pushes `/onboarding`, where the wizard runs without a session (banner shown) and Finish skips Supabase and replaces to `/today`. Production builds show a sign-in-required state instead.
- Completion — `app/onboarding.tsx` calls `completeOnboarding` (with the optional bill + profile patch), then `setDigestHour` + `setEnabled(true)` for the ON-by-default morning reminder (a denied permission never blocks), `markCompleted()` (context) and routes to `/today` — or to `/work?log=1` / `/lease` when the finish step's optional deep-links were used.

### Tasks engine — `src/lib/taskRules.ts` + `src/lib/tasks.ts` + `src/context/TasksContext.tsx`
- Pure rules (`src/lib/taskRules.ts`, zero runtime deps): local ISO date helpers (`toLocalIsoDate`, `getLocalTodayIso`, `addDaysIso`, `addMonthsIso` with month-end clamp, `getCompletedLocalDate`), `advanceDueDate`, `getCompletionTransition`, `matchesEnergyFilter`, `selectTodayTasks`, `selectUpcomingTasks`, `selectRecurringTasks`, `countPlanSegments`, `getDueDateLabel`/`getRecurrenceLabel`/`isTaskOverdue`/`formatShortDate`/`formatLongDate`, and the `EnergyFilter` (`all | low | medium | high`) + `PlanSegment` (`today | upcoming | recurring`) types.
- Completion semantics (`toggleTaskCompletion(task, now?)`): completing inserts a `task_logs` row (`user_id`, `task_id`, `completed_at`, `energy_level`, `note: null`). Non-recurring tasks become `completed = true, completed_at = now`; toggling them back clears both without logging. Recurring tasks (`daily` +1 day, `weekly` +7 days, `monthly` +1 calendar month from the later of `due_date` and today) advance `due_date` and stay `completed = false, completed_at = null` for the next cycle. The log insert runs first; if the task update fails the inserted log is deleted (best effort) and the error is thrown.
- Segmentation (energy filter applies to everything): **Today** = incomplete tasks with `due_date <= today` or no due date, plus a `completedToday` group (`completed` with local completion date = today); **Upcoming** = incomplete tasks with `due_date > today` (includes next occurrences of recurring tasks); **Recurring** = all tasks with `recurrence != none`. Sorting: `due_date` ascending (null last), then title (case-insensitive), then id.
- CRUD (`src/lib/tasks.ts`): `fetchTasks(userId)`, `createTask(userId, input)` (defaults energy `medium`, recurrence `none`, `is_seeded: false`, trimmed non-empty title), `updateTask(userId, taskId, patch)` (only provided fields), `deleteTask(userId, taskId)` (cascades `task_logs` via FK), plus `toggleTaskCompletion` and `getTaskErrorMessage`. Every write is scoped by `user_id` and verifies the affected row.
- Context (`TasksProvider` / `useTasks()`, `src/context/TasksContext.tsx`): mounted inside `OnboardingProvider` in `app/_layout.tsx`; loads tasks when `useOnboarding().status === "complete"` and a user exists (guest preview stays empty). Exposes `tasks`, `loading`, `refreshing`, `error`, `actionError`, `clearActionError`, `pendingIds`, `refresh()`, `createTask()`, `updateTask()`, `deleteTask()`, `toggleTask()`. Mutations update local state on success and surface failures via `actionError` (and throw).
- Today (#2): time-of-day greeting + glance chips (`TodayGlanceHeader` / `src/lib/todayRules.ts` — overdue, due today, done today, next bill, low supplies), `EnergyFilterBar`, active Today list + "Done today" group with completion toggles, empty states (with "Show all" when filtered out), pull-to-refresh, and `NextBillSlot` (`src/components/today/NextBillSlot.tsx`) wired to the next unpaid bill from `BudgetContext` (tapping opens `/budget`).
- Plan — Tasks View (#7): energy filter + `SegmentedControl` with Today / Upcoming / Recurring segments (counts reflect the filter), shared `TaskItem` rows, pull-to-refresh. Lives in `src/components/plan/PlanTasksView.tsx`; Plan tab switches between Tasks and Calendar views.

### Calendar & agenda — `src/lib/calendarRules.ts` + `src/lib/calendarEvents.ts` + `src/lib/bills.ts` + `src/context/CalendarDataContext.tsx`
- Pure rules (`src/lib/calendarRules.ts`, zero runtime deps): month helpers (`getMonthKeyFromIso`, `shiftMonthKey`, `daysInMonth`, `formatMonthTitle`, `getWeekdayLabels`), time/date helpers (`formatTimeLabel`, `getLocalDateFromTimestamp`), `collectCalendarItems`, `groupItemsByDate`, `getDotsForTypes`, `buildMonthCalendar`, `findDayCell`, `getCalendarErrorMessage`.
- Unified item mapping across the full visible grid range (leading/trailing adjacent-month days included):
  - **Tasks** → `due_date` (tasks with null due date are skipped); carry `due_time`/`timeLabel`, `energy_level`, `completed`.
  - **Events** → local calendar date of `starts_at` (multi-day events appear on their start date only); `all_day` events omit the time label; carries `location`, `startsAt`, `endsAt`.
  - **Bills** → bills with `due_day` 1..31 project to `min(due_day, daysInMonth)` for each month intersecting the visible range (schema stores only a day-of-month; `monthly` is the default and `weekly`/`yearly`/`one_time` keep the same day-of-month projection). Item id is `${bill.id}:${date}` so occurrences across months stay unique; `is_paid` renders Paid/Due.
- Grid: 5 or 6 weeks × 7 days honoring `home_profile.week_starts_on` (`sunday` default, `monday` optional; editable in Settings → Preferences, updating `OnboardingContext.profile` immediately). Day cells expose `isCurrentMonth`, `isToday`, `items`, `totalCount`, and `dots` (unique types in fixed order `task, event, bill`). Dot colors: task primary, event success, bill amber when any bill that day is unpaid (`getBillDotState === "due"`) or green when every bill that day is paid (`"paid"`). Within a day items sort tasks → events (all-day first, then start time) → bills, with case-insensitive title/id tie-breaks.
- Data access: `src/lib/calendarEvents.ts` — `fetchCalendarEvents`, `createCalendarEvent` (trimmed title, valid `starts_at`, optional `ends_at >= starts_at`), `updateCalendarEvent`, `deleteCalendarEvent` (user-scoped, row-verified; event creation is wired in Quick Create #3, edit/delete UI pending). Bills live in `BudgetContext` (see Budget section); `src/lib/bills.ts` has full CRUD + `markBillPaid`.
- Context: `CalendarDataProvider` / `useCalendarData()` mounted inside `BudgetProvider` in `app/_layout.tsx`; loads `calendar_events` when onboarding `status === "complete"` and a user is signed in (guest preview stays empty). Exposes `events`, `loading`, `refreshing`, `error`, `actionError`, `clearActionError`, `refresh()`, `createEvent()`, `updateEvent()`, `deleteEvent()`.
- Plan tab: segmented `Tasks` / `Calendar` switcher (`app/(tabs)/plan.tsx`). Calendar View (`src/components/plan/PlanCalendarView.tsx`) reads tasks (`TasksContext`), events (`CalendarDataContext`), and bills (`BudgetContext`), renders month nav (`‹ Month Year ›` + "Back to today"), `CalendarGrid` (weekday header, dot indicators + “Bills due”/“Bills paid” legend, accessible day buttons), and `CalendarAgenda` for the selected day (tasks via shared `TaskItem` with completion toggle, read-only event/bill rows, "Nothing scheduled" empty state). Tapping an adjacent-month day jumps to that month; pull-to-refresh reloads tasks + calendar + budget data.

### Budget & expenses — `src/lib/budgetRules.ts` + `src/lib/bills.ts` + `src/lib/expenses.ts` + `src/context/BudgetContext.tsx`
- Pure rules (`src/lib/budgetRules.ts`, zero runtime deps): date/currency helpers (`toCents`/`fromCents`/`roundCurrency`, `getLocalTodayIso`, `getNextBillOccurrenceDate`, `getMonthKeyFromIso`, `shiftMonthKey`), `selectNextUpcomingBill`, `selectBudgetBills`, `calculateBudgetSummary`, `selectMonthExpenses`, `selectRecentExpenses`, `buildBillPaymentExpense`, `getBudgetErrorMessage`, plus `BillLike`/`ExpenseLike`/`BudgetMonthSummary`/`UpcomingBillOccurrence` types.
- Summary math: **Income** = `home_profile.monthly_income` (CAD); **Spent** = sum of this month's `expenses.amount` (`spent_on` in the current local month, including bill-payment expenses); **Remaining** = Income − Spent. All sums run in integer cents (`toCents`) and round to 2 decimals; Remaining may be negative. Month key is local `YYYY-MM`.
- Bill occurrences: `getNextBillOccurrenceDate(due_day, todayIso)` → `min(due_day, daysInMonth)` in the current month when ≥ today, else next month (year rollover; due 31 → Feb 28/29). `selectNextUpcomingBill` = earliest unpaid bill with a due day (paid/undated bills skipped); `selectBudgetBills` = all bills with `{ bill, dueDate }` sorted by next occurrence (undated last; paid bills keep their chronological slot; title/id tie-breaks).
- Mark Paid (`markBillPaid(userId, bill, now?)` in `src/lib/bills.ts`): claims the `is_paid = false → true` transition with a conditional update (already-paid bills return `{ bill, expense: null }` — idempotent, no duplicate expense), sets `last_paid_at = now`, then inserts a linked `expenses` row (`bill_id`, `title = bill.name`, `amount`, `category`, `spent_on` = local today, `note: null`) from `buildBillPaymentExpense`. If the expense insert fails the bill is reverted to unpaid and the error is thrown.
- Bill/expense CRUD: `src/lib/bills.ts` — `fetchBills`, `createBill` (trimmed name, `amount >= 0`, `due_day` 1–31|null, defaults `monthly` / `CAD` / `is_paid: false`), `updateBill`, `deleteBill`, `markBillPaid`; `src/lib/expenses.ts` — `fetchExpenses` (newest first), `createExpense` (local today when `spent_on` omitted), `updateExpense`, `deleteExpense`. All user-scoped + row-verified; bill/expense creation is wired in Quick Create (#3), edit/delete UI pending. Income persistence: `updateMonthlyIncome(userId, value)` in `src/lib/onboarding.ts` (rounds to cents, verifies the updated `home_profile` row).
- Context: `BudgetProvider` / `useBudget()` mounted in `app/_layout.tsx` (`TasksProvider → BudgetProvider → CalendarDataProvider`); loads bills + expenses + `profiles.current_funds` once onboarding is `complete` + signed in; `monthlyIncome` comes from `useOnboarding().profile?.monthly_income ?? 0` with local state after edits. Exposes `bills`, `expenses`, `monthlyIncome`, `currentFunds`, `setCurrentFunds()`, `loading`, `refreshing`, `error`, `actionError`, `clearActionError`, `pendingBillIds`, `refresh()`, `setMonthlyIncome()`, `markBillPaid()`, bill CRUD, expense CRUD. **Single source for bills** — Budget, Today's NextBillSlot, and Calendar all read from here, so Mark Paid updates all three immediately. **Current Funds auto-deduction (v1.1.1):** `createExpense` (−amount; covers Quick Create expenses and Purchases mark-bought), `markBillPaid` (−bill amount only when an expense row was created), `updateExpense` (−difference), `deleteExpense` (+refund), all via best-effort `applyFundsDelta` → `adjustCurrentFunds` in `src/lib/funds.ts` (a failed funds write surfaces a non-fatal action notice). `setCurrentFunds(amount)` validates ≥ 0 and writes `profiles.current_funds`.
- Budget screen (#9, `app/(tabs)/budget.tsx` + `src/components/budget/`): `SegmentedControl` 3-button switcher (**`Fund` | `ExIn` | `Purchases`**, v1.1.1) directly under the header (same pattern as Plan; short labels + `numberOfLines={1}` fit narrow phones).
  - **Fund** (`FundView`) = Current Funds model: editable **Current Funds** (inline editor → `setCurrentFunds`, ≥ 0) − **Planned Spend** (planned Purchases estimated total incl. tax via `calculatePurchaseSummary` + unpaid bills via `getUnpaidBillsTotal`) = **Projected Leftover** (error tone when negative), breakdown caption “Purchases (est.) · Unpaid bills”; pure math in `src/lib/fundsRules.ts` (`buildFundsOverview`, `getUnpaidBillsTotal`). Followed by **Upcoming bills** (`BillRow`, **Mark Paid** → deducts Current Funds).
  - **ExIn** (`ExInView`) = Income & Expense view (v1.2): **Last month's total income** = gross from Work logged last month when available, else `home_profile.monthly_income` with the inline Edit income editor (manual fallback only); **This month's estimated income** = estimated net take-home read live from all active jobs' logged shifts + deductions/taxes (`useWork`; caption shows Gross / Deductions & taxes / hours / active jobs, or "Add a job in Work to estimate your income from logged shifts."), active tax preset label, and a **Log shift in Work** / **Set up Work** shortcut -> `/work` (`?log=1` opens the Log Shift modal); pure math in `src/lib/exInRules.ts` (`buildExInSummary`, optional `jobs` + `shifts`, delegating to `buildWorkSummary`); Expenses card with **Actual expenses this month** vs **Last month's actual expenses** and a delta row (more/less than last month); followed by **Recent expenses** (`ExpenseItem`, latest 5 + note).
  - **Purchases** (`BuyingView`) = Purchase List (below). `BudgetSummaryCard`/monthly-allowance wording removed. Combined pull-to-refresh (budget + purchases + consumables), load + action error banners.
- **Buying / Purchase List (v1.1)** — `src/lib/taxPresets.ts` + `src/lib/purchaseRules.ts` + `src/lib/purchaseItems.ts` + `src/context/PurchasesContext.tsx` + `src/components/buying/*` (inside Budget → Buying, kept separate from Supplies):
  - Tax presets (`taxPresets.ts`, data-driven): `TAX_COUNTRY_PRESETS` with Canada (13 provinces/territories: AB 5% GST; BC 12% GST 5 + PST 7; MB 12%; NB 15% HST; NL 15% HST; NT 5%; NS 14% HST [reduced from 15% on 2025-04-01, noted in the preset]; NU 5%; ON 13% HST; PE 15% HST; QC 14.975% GST 5 + QST 9.975; SK 11% GST 5 + PST 6; YT 5%). `getCountryPreset`/`getRegionPreset`/`isKnownRegion`/`getRegionOptions`/`getEffectiveTaxInfo` (custom rate override wins; `taxInclusive` flag), `parseCustomTaxRateInput` (percent input → fraction, blank → null), `formatCustomTaxRateInput`. Adding US/UK/AU/EU later = new `TAX_COUNTRY_PRESETS` rows only.
  - Purchase rules (`purchaseRules.ts`): categories + `getDefaultTaxExempt` (grocery true), `validatePurchaseDraft` (name required; quantity > 0; optional per-unit price; optional `plannedDate` ISO date; optional `listId` + `newListName`), Purchase Lists (v1.2.1): `PURCHASE_LIST_TYPE_OPTIONS` (Grocery/Household/Personal/Large items/Other), `isPurchaseListType`, `getPurchaseListTypeLabel`, `getDefaultCategoryForListType` (grocery->grocery, household->household, personal->personal, large_items/other->other), `getDefaultListTypeForCategory`, `validatePurchaseListDraft`, `filterPurchaseItems(items, status, category, listFilter)` (`all` | `none` | listId), `getPlannedDateLabel` ("Target today" / "Target tomorrow" / "Target Dec 26"), `validateBoughtDraft` (final price/quantity, blank price falls back to estimate), `calculatePurchaseLineTotals` / `calculatePurchaseSummary` (integer-cent math honoring `tax_exempt` and `tax_inclusive`, `taxRateLabel`), `buildPurchaseExpenseInput` (line total incl. tax → expense `title`/`amount`/`category`/`spent_on`/`note`), `filterPurchaseItems` (planned/history + category), `getPurchaseDateLabel`, `getPurchaseErrorMessage`.
  - Data/context (`purchaseItems.ts` + `PurchasesContext.tsx`, mounted inside `SafetyProvider` in `app/_layout.tsx` so it can use Safety/Budget/Consumables): user-scoped CRUD + `markPurchaseItemBought`; `markBought(item, draft)` (v1.1.1): (1) optional expense via `BudgetContext.createExpense` (which also deducts Current Funds), (2) **ALWAYS syncs Supplies** via `planSupplySync` — restocks the chosen supply id, else matches an existing supply by case-insensitive name, else creates a new one (`quantity += bought quantity`, `last_restocked_at = purchased_at`, `last_price = actual unit price`), (3) moves the item to History (`status='bought'`, `actual_price`, `quantity`, `purchased_at`, `linked_expense_id`, `linked_supply_id` always set). Purchase Lists data: `src/lib/purchaseLists.ts` (`fetchPurchaseLists`, `createPurchaseList`, `updatePurchaseList`, `deletePurchaseList`); `PurchasesContext` loads `lists` alongside `items` and exposes `lists`, `createList`, `updateList`, `deleteList`; `createItem`/`updateItem` accept an optional `newListName` (find-or-create list by case-insensitive name, type defaulting from the item category), resolve `list_name` from the attached list, and mirror ON DELETE SET NULL locally when a list is deleted (items keep `list_name`). Compensation: failed supply sync deletes the just-logged expense; failed History update deletes the expense and best-effort reverts the supply (restore snapshot or delete the created row).
  - UI (`BuyingView`, `PurchaseItemRow`, `PurchaseItemFormModal`, `MarkBoughtSheet`): Planned/History tabs + category pills (`All`/`Grocery`/`Household`/`Personal`/`Other`); Planned summary card (item count, subtotal, est. tax, est. total, tax label + tax-exempt count; History shows actual totals); Add/Edit modal (name, category, quantity + unit, store, per-unit estimated price, Tax-exempt toggle defaulting true for groceries, notes, optional Supply link) with **purchase-history autocomplete** under Item name (`getPurchaseHistorySuggestions` — bought items only, case-insensitive name match, deduped by name keeping the latest purchase, newest first, max 5; tapping prefills name/category/store/unit/quantity/estimated price/tax-exempt); Mark bought confirm sheet (prefilled est. price/store, actual price + quantity, live Subtotal/Tax/Total, **Add to Expenses** default on, always-on **Supplies sync** chips: `Auto (match or create)` + existing supplies). v1.2.1: the Add/Edit modal also has an optional **Target / purchase date** (`CalendarDateField`) and an **Attach to list** section (None + existing lists + "Or type a new list name" which creates the list inline); `PurchaseItemRow` shows subtle warning Target-date and primary list-name badges; `BuyingView` shows a **List** filter chip row (`All lists` / `No list` / each list) when at least one list exists.
  - **Supplies start empty (v1.1.1):** `buildStarterSeedPlan` seeds tasks only (`consumables: []`) — new users get a clean Supplies list with an **Add supply** empty-state button (`app/supplies.tsx` → Quick Create supply mode). Existing supplies are untouched; `consumables.last_price` records the last-bought unit price from the Purchases sync.
- Today (#2): `NextBillSlot` receives the `selectNextUpcomingBill` result (bill name, CAD amount, `getDueDateLabel`, Due badge; loading/no-bill states) and opens `/budget` on press; Today refreshes/errors combine tasks + budget.
- Calendar (#8): bill dot color syncs paid status via `getBillDotState(items)` in `calendarRules.ts` — `"due"` (amber) when any bill that day is unpaid, `"paid"` (green) when every bill that day is paid, `null` when no bills; agenda Paid/Due badges read the same updated bills from `BudgetContext`.

### Quick Create — `src/lib/quickCreateRules.ts` + `src/components/quick-create/*` + `app/quick-create.tsx`
- Pure rules (`src/lib/quickCreateRules.ts`, zero runtime deps): `QuickCreateActionKey = task | event | expense_bill | note | supply_document | purchase`, `QUICK_ACTION_ORDER` (standard order, 6 actions), `getSuggestedQuickAction(pathname, planView)`, `getSuggestedSupplyDocumentMode(pathname)`, `shouldOpenQuickCreateMenu(pathname)` (true only for `/today`), `getOrderedQuickActions(suggested)` (suggested pinned first, all 6 present), `buildQuickCreateParams(pathname, planView)`, `buildQuickCreateTargetParams(pathname, planView)`, `resolveQuickActionParam` / `resolveOptionalQuickActionParam` / `resolveSupplyDocumentModeParam`, input parsers (`parseIsoDateInput` real-date check, `parseTimeInput` 24h → `HH:MM`, `parseCurrencyInput`, `parseDecimalInput`, `parseWholeNumberInput`, `combineLocalDateTime` local → ISO timestamp, `buildPendingDocumentPath`), and draft validators/payload builders (`validateTaskDraft`, `validateEventDraft`, `validateExpenseDraft`, `validateBillDraft`, `validateNoteDraft`, `validateSupplyDraft`, `validateDocumentDraft`; purchase uses `validatePurchaseDraft` in `purchaseRules.ts`).
- Context-aware suggestions (route when the + is tapped, plus active Plan subview from `src/lib/planViewStore.ts`, updated by `app/(tabs)/plan.tsx`): Today / Plan (Tasks) → New Task; Plan (Calendar) → New Event; Budget → New Expense/Bill; Notes → New Note; Supplies / Vault → Add Supply/Document (Vault also sets `mode=document`); More / other → New Task. `QuickCreateButton` (tab FAB) and `QuickCreateHeaderButton` (header trigger on Notes/Supplies/Vault; optional `label` renders a `+ {label}` pill — Notes uses `+ New`) push `/quick-create` with `{ suggest, mode, action }` params (`buildQuickCreateTargetParams`); `action` opens the matching form directly, and the sheet’s back chevron reveals the full action list (`resolveOptionalQuickActionParam` returns null when only `suggest` is present). On Today the center FAB passes only `{ suggest, mode }` (`shouldOpenQuickCreateMenu`) so it always shows the full menu; other tabs keep the direct form.
- Sheet (`QuickCreateSheet`): root-Stack modal rendered as a bottom sheet (dim backdrop tap-to-close, drag handle, close button, `KeyboardAvoidingView` + scroll, safe-area padding). List view shows all 6 actions in `getOrderedQuickActions` order with the suggested one pinned first + “Suggested” badge and light primary tint. Selecting an action opens its inline form (back arrow returns to the list) except **Planned purchase** (`cart-outline`), which closes the sheet and navigates to the Budget tab’s Purchases section with the Add modal already open (`router.replace("/budget", { section: "purchases", add: <token> })`); saving validates via the pure draft validator, calls the shared context mutation, and immediately dismisses — contexts update local state so Today/Plan/Budget/Calendar refresh across tabs.
- Forms: `TaskQuickForm` (`createTask`, energy default `profile.default_energy ?? "medium"`), `EventQuickForm` (`createEvent`; all-day or start/end times, local → ISO), `MoneyQuickForm` (`Expense | Bill` toggle → `createExpense` / `createBill`), `NoteQuickForm` (`createNote`), `SupplyDocumentQuickForm` (`Supply | Document` toggle → `createConsumable`; Document mode has an optional **Choose file** picker (expo-document-picker) → `uploadDocument` to the private `vault` bucket, or metadata-only `createDocument` with a `pending/<ts>` path when no file is picked). Inline validation/error banner per form. Shared `QuickToggleRow` accepts an optional `disabled` prop (dims the row + sets `accessibilityState.disabled`).
- New data layers + contexts: `src/lib/notes.ts` / `NotesContext.tsx` (`useNotes`), `src/lib/consumables.ts` / `ConsumablesContext.tsx` (`useConsumables`; duplicate-name 23505 → “A supply with this name already exists.”), `src/lib/documents.ts` / `DocumentsContext.tsx` (`useDocuments`). All user-scoped, row-verified, loaded when onboarding is `complete` + signed in, and mounted in `app/_layout.tsx` (`Tasks → Budget → Calendar → Notes → Consumables → Documents → Stack`). Notes/Supplies screens consume these contexts; Vault consumes `useDocuments` in [C9].

### Supplies, Notes & More — `src/lib/supplyRules.ts` + `src/lib/noteRules.ts` + `app/supplies.tsx` + `app/notes.tsx` + `app/(tabs)/more.tsx`
- Pure supply rules (`src/lib/supplyRules.ts`, zero runtime deps): `getSupplyStatus` (`out` when `quantity <= 0`; `low` when `quantity <= restock_threshold`; else `ok`), `isLowStock`, `getRestockUpdate(item, now?)` (`+1` quantity rounded to 2 decimals + `last_restocked_at = now`), `getConsumeUpdate(item)` (one unit, clamped at 0, timestamp untouched), `sortConsumablesForSupplies` (out → low → ok, then case-insensitive name/id), `countLowStock`, `formatQuantity`, `getLastRestockedLabel` (“Never restocked” / “Restocked today” / “Restocked Dec 16” + year); v1.2.1 inventory form helpers: `SUPPLY_CATEGORY_OPTIONS` (None/Grocery/Household/Personal/Other), `getSupplyCategoryOptions(current)` (keeps custom categories), `buildNewSupplyItemDraft`, `buildSupplyItemDraft(item)` (low-stock toggle from `restock_threshold > 0`, last price, last bought date from `last_restocked_at`), `validateSupplyItemDraft` (name required, quantity >= 0, threshold only when low-stock alert on [else 0], optional last price, optional last-bought date -> local-noon timestamp).
- Consumables engine: `ConsumableUpdateInput` accepts `last_restocked_at`; `ConsumablesContext` adds `pendingIds` (ref-guarded) plus `restockConsumable()` (stamps `last_restocked_at`) and `consumeConsumable()`, both replacing the row locally on success and surfacing failures.
- Supplies screen (#4): header `< More` + Quick Create `+`; summary line “N supplies · M need restock” + “Tap a supply to restock +1.”; `SupplyRow` (quantity/unit box tinted by status, name, Out/Low badge, category, restock threshold, last-restocked label) — **main row press restocks +1**, trailing `−` consumes one (disabled at 0); sorted out → low → ok; pull-to-refresh, loading + error banners, empty state.
- Pure note rules (`src/lib/noteRules.ts`, zero runtime deps): `filterNotes` (case-insensitive token AND across `title + body`; empty query returns all), `sortNotesForDisplay` (pinned first → `updated_at` desc → `created_at` desc → id), `selectNotes` (filter + sort), `getNoteExcerpt` (whitespace-collapsed, ellipsis), `getNoteUpdatedLabel` (“Updated today” / “Updated Dec 15” + year).
- Notes screen (#10): header `< More` + `QuickCreateHeaderButton label="New"` (`+ New` → Quick Create suggested New Note); search field with clear button + result count; `NoteCard` (pin icon, title, 2-line excerpt, updated label; body tap opens editor, trailing pin toggle → `updateNote({ pinned })`); inline `NoteEditorCard` (title/body/pin → `updateNote`, two-step Delete confirm → `deleteNote`, Cancel); no-notes and no-search-results empty states; pull-to-refresh + error banners.
- More hub (#11): keeps `ScreenHeader` gear → `/settings` (`SettingsGearButton`) and all sub-screen `< More` back links; live badges from contexts — Supplies `${n} low` warning from `countLowStock(consumables)`, Notes count, Vault count (Safety & ICE Card has no badge).
- **v1.3.1 additions (`014_v131_polish.sql`):** supply fill levels — `FILL_LEVEL_PRESETS` (Full 100 / 75% / Half 50 / 25% / Empty 0), `FILL_LEVEL_LOW_THRESHOLD = 25`, `getFillLevelStatus(item)` → `disabled | empty (0) | low (≤25) | ok`, `isFillLevelLow`, `getFillLevelLabel`, `getFillLevelFraction`, `validateFillLevelPctInput`; `SupplyItemDraftInput`/`SupplyItemPayload` gain `trackFillLevel`/`fillLevelPct` ↔ `track_fill_level`/`fill_level_pct` (payload null when off; `validateSupplyItemDraft` rejects non-whole/out-of-range values only while on); `consumables.ts` validates `fill_level_pct` as a whole 0–100 and clears it when `track_fill_level` is turned off; `SupplyRow` shows a fill bar + label and **Low fill** (≤25%) / **Fill empty** (0%) badges only when `track_fill_level` is true (items without it render exactly as before); `SupplyItemFormModal` has the Track fill level toggle + presets + percent field + live preview. Notebooks — `NOTEBOOK_COLOR_OPTIONS` (blue/green/amber/red/purple/slate hex dots), `isNotebookColor`, `getNotebookColorHex`, `buildNotebookDraft`, `validateNotebookDraft` (title required, colour key validated, blank → null), `sortNotebooks`, `groupNotesByNotebook` (notebooks A→Z with pinned-first notes; orphan/unknown `notebook_id` + null → `singleNotes`), `countNotesByNotebook` (derived, no stored counter), `getNotebookForNote`; `lib/notebooks.ts` verified-row CRUD; `NotesContext` loads notes + notebooks in parallel and mirrors ON DELETE SET NULL locally when a notebook is deleted; More hub adds the conditional **Vehicles** row (`profiles.has_transport` + `N due` badge from `countDueVehicleReminders(getVehicleReminders(...))`).

### Vault & Safety/ICE — `src/lib/vaultRules.ts` + `src/lib/vaultStorage.ts` + `src/lib/safetyRules.ts` + `src/lib/safety.ts` + `src/lib/icePdfExport.ts` + `src/context/SafetyContext.tsx`
- Pure vault rules (`src/lib/vaultRules.ts`, zero runtime deps): `sanitizeFileName` (strips paths/unsafe chars, whitespace → `-`, caps 80 chars, fallback `document`), `buildVaultStoragePath(userId, fileName, now?)` → `${userId}/${now}-${safeName}` (first folder always the user id → matches `storage.objects` RLS), `isPendingStoragePath`, `formatFileSize`, `getDocumentTypeLabel`, `getDocumentFileLabel` (“No file yet” for pending paths), `filterDocuments` (case-insensitive token AND across title + notes + type label), `sortDocumentsForVault` (updated desc → created desc → id), `selectDocuments`, `getDocumentUpdatedLabel`.
- Storage ops (`src/lib/vaultStorage.ts`): `VAULT_BUCKET = "vault"`; `uploadVaultFile(userId, { uri, name, mimeType?, size? })` reads bytes via `readPickedFileBytes` (v1.5.3: `expo-file-system` `File.arrayBuffer()` on native, browser `fetch` + `response.ok` check on web) with the `getUploadBytesError` guard (`MIN_UPLOAD_BYTES = 64`) and uploads with `contentType` (`upsert: false`), returns `{ storage_path, mime_type, size_bytes }`; `getVaultSignedUrl(storagePath, 60)` via `createSignedUrl` (throws for pending paths); `removeVaultFile(storagePath)` skips pending paths; `getVaultErrorMessage`.
- `DocumentsContext` additions: ref-guarded `pendingIds`; `uploadDocument({ title, doc_type, notes?, file })` uploads then inserts metadata (removes the uploaded object as compensation if the row insert fails); `deleteDocument(id)` removes the Storage object first (skipping pending) then the row; `getDocumentSignedUrl(id)` resolves a short-lived URL for Open.
- Vault screen (#5, `app/vault.tsx` + `src/components/vault/DocumentCard.tsx`): search field + result count; cards with type icon/badge, title, notes excerpt, updated label, file size or “No file yet”; **Open** (signed URL → `Linking.openURL`) for uploaded files; two-step **Delete** (storage + row, per-row pending spinner); empty states (“No documents yet” with **Add document** → `/quick-create?suggest=supply_document&mode=document&action=supply_document`, and “No documents match” + Clear search); pull-to-refresh + error banners; header `+` opens Quick Create Document mode (with file picker).
- Pure safety rules (`src/lib/safetyRules.ts`, zero runtime deps): `emptySafetyCard`, `getPrimaryContact`, `normalizeEmergencyContacts` (trim, drop empty rows, keep exactly one primary — first flagged else promote first — primary first), `applyProfileDefaultContact` (when card has no contacts, prefill primary from `profiles.emergency_contact_name/phone`), `validateSafetyCardDraft` (trims text fields to null when empty; non-empty contacts require **name + phone**; returns `{ payload, primaryContact }`), `escapeHtml`, `buildIceCardHtml({ card, profile, generatedAt, hasPets = false })` (self-contained print HTML: Safety & ICE Card title, generated timestamp, Household member from profile, Medical, Emergency contacts with PRIMARY badge, Pet care — rendered only when `hasPets` is true, even if `pet_care_notes` has stored text — Entry notes, HTML-escaped, “Not provided” / “No emergency contacts saved.” fallbacks).
- Safety data (`src/lib/safety.ts`): `fetchEmergencyCard`, `fetchSafetyProfile`, `saveSafetyCard(userId, input)` — upserts `emergency_card` on `user_id`, then upserts `profiles` (`emergency_contact_name/phone`) from `primaryContact` (nulls when none) → **primary ICE contact ↔ Profile default contact sync**; returns `{ card, profile }`. Profile edits save the shared `profiles` row via `SafetyContext.saveProfile(patch)` (`src/lib/profile.ts` `updateProfile`), update `profile` state, and reapply `applyProfileDefaultContact` so the ICE card prefills from the default only when it has no saved contacts (existing ICE contacts are never overwritten).
- `SafetyProvider` / `useSafety()` (mounted in `app/_layout.tsx` inside `DocumentsProvider`): loads card + profile when onboarding is `complete` + signed in, applies `applyProfileDefaultContact`; exposes `card` (with `updated_at` when loaded/saved), `profile`, `loading`, `refreshing`, `error`, `actionError`, `clearActionError`, `refresh()`, `saveCard(input)`.
- Offline PDF export (`src/lib/icePdfExport.ts`): `exportIceCardPdf(html)` — web → `Print.printAsync` (browser print / Save as PDF, offline); native → `Print.printToFileAsync` then `Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" })` when sharing is available, else `Print.printAsync`. No network calls; HTML built locally.
- Safety screen (#6, `app/safety.tsx` + `src/components/safety/SafetyForm.tsx`): `< More` header; cards for Medical (blood type, allergies, medical conditions, medications), Emergency contacts (repeatable contact cards with name/relationship/phone, Primary selector, remove, Add contact; helper text about Profile sync), Pet care (only rendered when `home_profile.has_pets` is true; notes + pets-on-file hint from `home_profile.pets`), Entry notes; **Save changes** (validate → `saveCard`, inline errors, saved notice) and **Export PDF** (validate current draft → `buildIceCardHtml({ ..., hasPets })` → `exportIceCardPdf`); pull-to-refresh + load/action error banners.
- Pet care visibility (C9 follow-up): `SafetyForm` reads `home_profile.has_pets` from `useOnboarding()`; toggling “I have pets” in Profile (`app/settings/profile.tsx`, `QuickToggleRow` with in-flight spinner + inline error) calls `OnboardingContext.updateHasPets` → `updateHasPets`, updating shared profile state so Safety + PDF reflect it immediately. Saved `pet_care_notes` are preserved (not cleared) when toggled off and reappear when toggled back on.
- Dependencies added: `expo-print`, `expo-sharing`, `expo-document-picker` (SDK 58 compatible via `npx expo install`).

### Renter Care (v1.3) — `src/lib/renterCareRules.ts` + `src/lib/renterCare.ts` + `src/context/RenterCareContext.tsx` + `src/lib/pdfExport.ts` + `app/maintenance.tsx` + `app/lease.tsx` + `src/components/renter/*`
- Pure rules (`renterCareRules.ts`, zero runtime side effects): option lists + label helpers for maintenance category (`plumbing`/`electrical`/`hvac`/`appliance`/`pest`/`general`/`other`), priority (`low`/`normal`/`urgent`), status (`open`/`in_progress`/`resolved`), condition rating (`excellent`/`good`/`fair`/`damaged`), log type (`move_in`/`move_out`); maintenance `buildNewMaintenanceDraft` / `buildMaintenanceDraft` / `validateMaintenanceDraft` (title required, enum checks, optional ISO dates, optional cost, `resolved_date` defaults to today when status = `resolved` and blank), `countMaintenanceByStatus`, `filterMaintenanceRequests`, `sortMaintenanceRequests` (open → in_progress → resolved, urgent first, newest submitted first); lease `DEFAULT_NOTICE_DAYS = 60`, `buildNewLeaseDraft` / `buildLeaseDraft` / `validateLeaseDraft` (optional dates, end ≥ start, notice whole days 0–365 default 60, optional deposit, light email check), `sortLeasesForDisplay`, `selectActiveLease` (most recent lease with `lease_end` null or ≥ today — multiple historical leases allowed), `buildLeaseCountdown` (`daysLeft`, `isExpired`, `noticeDeadline = lease_end - notice_days_before`, `daysUntilNotice`, `noticePassed`, `insuranceDaysLeft`), `formatDaysCountdown` / `getLeaseDaysLabel` / `getNoticeDeadlineLabel` / `getInsuranceRenewalLabel`; condition log `buildNewConditionDraft` / `buildConditionDraft` / `validateConditionDraft`, `sortConditionLogs`, `groupConditionLogsByRoom`, `countConditionLogs`, `buildConditionReportHtml` (self-contained print HTML — lease summary, Move-In/Move-Out sections grouped by room, ratings/notes/date, “Photo on file (private vault)” note, HTML-escaped via `safetyRules.escapeHtml`); `getRenterCareErrorMessage`.
- Data (`renterCare.ts`): verified-row CRUD for `maintenance_requests`, `lease_profiles`, `condition_logs` (user-scoped; `deleteConditionLog` returns the deleted `photo_path` for cleanup).
- Context (`RenterCareContext.tsx`, `useRenterCare`): loads the three tables in parallel after onboarding; `loading`/`refreshing`/`error`/`actionError`/`clearActionError`/`refresh` + request/lease/condition CRUD. Deleting a condition entry or replacing/removing its photo best-effort removes the old private `vault` object (`removeVaultFile`). Mounted in `app/_layout.tsx` inside `SafetyProvider`; **Sync now** (`SettingsCloudSyncCard`) refreshes it; JSON export covers 20 tables.
- Photos: picked with `expo-image-picker` (existing permission flow), validated with `validateVaultFile` (6-MIME allowlist / 20 MB), uploaded via `uploadVaultFile` into the private `vault` bucket (`<userId>/…`), stored on `condition_logs.photo_path`, previewed with `ConditionPhotoThumb` via short-lived `getVaultSignedUrl`.
- PDF: `pdfExport.exportHtmlToPdf(html, dialogTitle)` (web `Print.printAsync`, native `printToFileAsync` + `expo-sharing`); `icePdfExport.exportIceCardPdf` now delegates to it. Condition Report export is text-only (photos referenced as “photo on file”).
- Maintenance screen (#15) + Lease & Condition Log screen (#16) as described in Stack Routes; More hub adds **Maintenance** (`N open` badge) and **Lease & Condition Log** (`Nd left` / `Ended` badge).

### Digital ID Cards & Contact Book (v1.4) — `src/lib/idCardRules.ts` + `src/lib/contactRules.ts` + `src/lib/idCards.ts` + `src/lib/contacts.ts` + `src/context/IdCardsContext.tsx` + `src/context/ContactsContext.tsx` + `app/ids.tsx` + `app/contacts.tsx` + `src/components/ids/*` + `src/components/contacts/*`
- **Security model:** every ID scan (front/back image or PDF) is validated with `validateVaultFile` (strict 6-MIME allowlist / 20 MB), uploaded with `uploadVaultFile` into the existing private `vault` bucket (`public = false`, `<auth.uid()>/…` folder RLS from `004`/`006`), and stored on the row as an object path only. Previews resolve short-lived signed URLs (`getVaultSignedUrl(path, 300)`, component-state only — nothing cached publicly, never `getPublicUrl`, signed URLs are not persisted or shared to the system browser). Deleting a card removes the DB row first, then best-effort `removeVaultFile` for both scans; replacing/removing a scan best-effort removes the old object. Document numbers are **masked by default** in the UI and only revealed via the eye toggle; tile reveal state resets on unmount/refresh.
- Pure ID rules (`src/lib/idCardRules.ts`, zero runtime deps beyond date helpers): `ID_CARD_TYPE_OPTIONS` (Passport / Driver's licence / Health card / National ID / Student ID / Other) + `isIdCardType` / `getIdCardTypeLabel`; `ID_EXPIRY_WARNING_DAYS = 90`; `maskDocumentNumber` (last 4 chars visible, ≤4 fully masked, blank → null) + `getDocumentNumberDisplay(value, revealed)`; `buildIdCardDraft` / `validateIdCardDraft` (label* required, type enum, optional ISO dates, expiry ≥ issue, trim optionals) → `IdCardPayload`; `sortIdCards` (label A→Z); `getIdCardExpiry(card, todayIso)` → `{ date, daysLeft, status: none|expired|expiring|valid, isExpired, isExpiringSoon }`; `getIdCardExpiryLabel` (“No expiry date” / “Expired 3 days ago” / “Expires today” / “Expires in 45 days” / “Expires Jan 5, 2027”); `getIdCardStatusBadge` (`Expired` error / `Expiring soon` warning / null); `isIdCardExpiringSoon`, `countExpiringIdCards` (More `N expiring` badge); `getIdCardErrorMessage`.
- Pure contact rules (`src/lib/contactRules.ts`): `CONTACT_RELATIONSHIP_OPTIONS` + `isContactRelationship` / `getContactRelationshipLabel`; `buildContactDraft` / `validateContactDraft` (name* required, relationship enum, optional email via `isLikelyEmail`, light phone check — ≥7 digits and allowed chars, trim optionals, `is_favorite` bool) → `ContactPayload`; `filterContacts(contacts, query, relationship)` (token AND across name / relationship label / phone / email / address / socials / notes; `all` or one relationship); `sortContactsForDisplay` (**favorites first**, then name A→Z, id) + `selectContacts`; `countFavoriteContacts`; `countContactsByRelationship` (filter-pill counts); `getContactInitials` (via `getProfileInitials`); `buildTelHref` / `buildMailtoHref`; `getContactErrorMessage`.
- Data + contexts: `src/lib/idCards.ts` verified-row CRUD (`deleteIdCard` returns the deleted row for Vault cleanup; `IdCardSavePayload = IdCardPayload & { front_photo_path, back_photo_path }`); `src/lib/contacts.ts` verified-row CRUD; `IdCardsContext` (`useIdCards`: cards, loading/refreshing/error/actionError/clearActionError/refresh, CRUD, best-effort `removeVaultFile` on delete/replace/remove) and `ContactsContext` (`useContacts`) mounted in `app/_layout.tsx` inside `SafetyProvider`; **Sync now** refreshes both; JSON export covers **22 tables** (`id_cards`, `contacts` — scan paths as metadata only).
- More hub (v1.4 polish): `ScreenHeader` gained an optional `left` slot; the More -> App card ends with the `MoreSignOutButton` row (v1.5.3, labelled "Sign out / Sign out of this device", `bg-error-soft` icon tile; the header keeps only `SettingsGearButton`) (`log-out-outline` icon → in-app confirmation modal “Sign out of Keepwell OS?” with Cancel / Sign out, spinner + inline auth error, try/finally, `signOut()` → `router.replace("/sign-in")`; hidden when signed out) on the left and `SettingsGearButton` on the right. The hub list adds **ID Cards** (`card-outline`, `N expiring` warning badge) and **Contacts** (`people-outline`, count badge) after Safety & ICE Card, then **Settings** (`settings-outline` → `/settings`) and **Profile** (`person-circle-outline` → `/settings/profile`) as the last two rows for quick access.

### Settings, Profile, Daily Digest & Data Export (C10) — `src/lib/settingsRules.ts` + `src/lib/profileRules.ts` + `src/lib/digestRules.ts` + `src/lib/exportRules.ts`
- Pure settings rules (`src/lib/settingsRules.ts`, zero runtime deps): option constants/labels (`HOME_TYPE_OPTIONS`, `LAUNDRY_SETUP_OPTIONS`, `DEFAULT_ENERGY_OPTIONS`, `WEEK_START_OPTIONS`, `CURRENCY_LABEL = "CAD — Canadian dollar"`), `formatTimeForInput` / `normalizeQuietTime` (Postgres `HH:MM:SS` → `HH:MM`), `getQuietHoursSummary`, `validateQuietHoursDraft` (disabled → both null; enabled requires valid `HH:MM` start/end and rejects equal times), `buildHomeProfilePatch` (validates `HomePreferencesPatch`: `home_type`, `laundry_setup`, `has_pets`, `quiet_hours_start`, `quiet_hours_end`, `default_energy`, `week_starts_on`), `getHomeTypeLabel` / `getLaundrySetupLabel`.
- Pure profile rules (`src/lib/profileRules.ts`, zero runtime deps): `validateProfileDraft` (trims text to null; optional email format check; emergency default contact requires both name and phone or both blank), `buildProfileDraft(row, fallbackEmail)`, `buildTransportSettingsPayload(hasTransport, transportTypes)` (v1.3.1 — normalizes known transport types via `onboardingRules.normalizeTransportTypes`; clears types when off; the profile form payload does not include transport columns so Save Changes leaves them untouched), `getAvatarExtension` / `validateAvatarFile` (JPG/PNG/WebP, ≤ 5 MB, non-empty), `buildAvatarStoragePath(userId, mime, now?)` → `${userId}/avatar-<timestamp>.<ext>`, `isExternalAvatarUrl`, `getProfileInitials`; constants `AVATAR_BUCKET = "avatars"`, `AVATAR_MAX_BYTES`.
- Profile data + avatar Storage (`src/lib/profile.ts`): `updateProfile(userId, patch)` (editable profile fields incl. emergency default contact; row-verified), `uploadAvatar(userId, { uri, mimeType, size })` (`readPickedFileBytes` + `getUploadBytesError` 64-byte guard (v1.5.3) → private `avatars` bucket with normalized image content type), `getAvatarSignedUrl(path, expiresIn = AVATAR_SIGNED_URL_EXPIRES_IN)` (`createSignedUrl` only, 1-hour default; never `getPublicUrl`), `AVATAR_SIGNED_URL_EXPIRES_IN = 3600`, `removeAvatarFile(path)` (best-effort cleanup for replaced/removed photos), `getProfileErrorMessage`. `SafetyContext.saveProfile(patch)` updates the shared `profiles` row, refreshes the ICE default-contact prefill when the card has no contacts, and preserves `updated_at`.
- Settings screen (#12, `app/settings/index.tsx`): root Stack → tab bar hidden, `< ScreenHeader title="Settings" backLabel="Back" onBack={() => goBackOr("/today")} />`. Profile card (`ProfileAvatar` signed-URL thumbnail + name/email → `/settings/profile`); `SettingsHomeSetupCard` (home type + laundry chips, “I have pets” toggle, immediate persist via `OnboardingContext.updateHomeProfile` with spinner/inline error); **Replay onboarding** row (`Card` → `/onboarding?replay=1`, prefilled wizard that skips re-seeding); `SettingsPreferencesCard` (Quiet Hours toggle/time fields + Save, Daily digest toggle, Default Energy segmented, fixed CAD row, Start of Week segmented); `SettingsDataSafetyCard` (JSON export button + Safety/Vault links); `SettingsCloudSyncCard` (signed-in email + **Sync now** refreshing Tasks/Budget/Calendar/Notes (+ notebooks)/Consumables/Documents/Safety/Work/Renter Care/Vehicles/ID Cards/Contacts contexts); `SettingsSignOutCard` (two-step confirm → `signOut()` → `/sign-in`). Pull-to-refresh refreshes Safety profile state; guest states disable mutations.
- Profile screen (#13, `app/settings/profile.tsx`): root Stack hidden tab bar, `< Settings` back link; `ProfileAvatar` preview; **Choose photo** (`expo-image-picker` `launchImageLibraryAsync` with native permission request; file validated before upload) / **Remove photo** / best-effort old-object cleanup; contact fields (Full name, Email prefilled from auth email, Phone, Address); Emergency default contact card; existing Pet care toggle; **Save Changes** (validate → optional avatar upload → `saveProfile` → cleanup → saved notice “Profile saved — Safety & ICE Card updated.”, inline errors, spinner). Reusable `ProfileAvatar` resolves private paths through 1-hour `createSignedUrl` URLs (`AVATAR_SIGNED_URL_EXPIRES_IN = 3600`; never `getPublicUrl`), refreshes them on screen focus (`useFocusEffect`), pull-to-refresh/retry, remove, and after save/upload (via `refreshKey`), keeps the current image during same-path refresh, drops stale different-path URLs, and falls back to initials.
- Shared UI: `src/components/settings/OptionChipGroup.tsx` (wrap-friendly single-select chips with disabled state); `QuickTextField` now accepts optional `editable` (default true, dims + sets `accessibilityState.disabled`).
- Pure anti-nag digest rules (`src/lib/digestRules.ts`, zero runtime deps): `getQuietHoursWindow` / `parseTimeToMinutes` / `formatClockMinutes` (supports overnight wrap, null for unset/equal), `isWithinQuietHours`, `getNextDigestTime(now, quietStart, quietEnd, digestHour = 9, digestMinute = 0)` (next future 9:00 local outside quiet hours; shifts to quiet end or next day, 14-day guard), `buildDailyDigestPlan` (counts incomplete overdue tasks, incomplete tasks due today, and unpaid bills whose next clamped occurrence is within 0–3 days; returns `shouldNotify: false` with no title/body/time when nothing is actionable; calm copy `"<n> overdue task(s) · <n> task(s) due today · <n> bill(s) due soon. Open Keepwell OS when you have a moment."`; `dedupeKey` = local delivery date), `formatDigestScheduleLabel` (“Today/Tomorrow at 9:00 AM” / “Dec 21 at 9:00 AM”), `toLocalDateKey`.
- Device-local digest notifications (`src/lib/digestNotifications.ts` + `src/context/DigestContext.tsx`): supported on `ios`/`android` only (web toggle disabled); AsyncStorage key `keepwell:digest:v1:<userId>` (one-time legacy fallback read of `hearth:digest:v1:<userId>` — v1.12.0) stores `{ enabled, scheduledId, lastScheduledKey }`; `readDigestPrefs` / `writeDigestPrefs`; `getDigestPermissionGranted` / `requestDigestPermission`; Android channel `DIGEST_CHANNEL_ID = "daily-digest-v2"` (validated non-empty) configured with only `{ name: DIGEST_CHANNEL_NAME = "Daily digest", importance: AndroidImportance.HIGH }` — no `vibrationPattern`/`sound`/`lightColor`/null keys; `scheduleDigestNotification` creates one one-shot `DATE` trigger with `sound: "default"` (v1.14.1; was `sound: false`), `cancelScheduledDigest`; the module installs `Notifications.setNotificationHandler` with `{ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }` (v1.14.1 — `shouldPlaySound: false` suppressed the Android heads-up alert), and `sendTestNotification(seconds = 5)` requests permission, ensures the channel and schedules a one-shot test notification (`sound: "default"`) for the Settings → Preferences → Daily digest **Send test notification (5s)** button (`__DEV__` or the `admin` access tag). **v1.14.1: the Android Expo Go guard was removed** — local notifications run in Expo Go (only remote push was removed in SDK 53), so `DIGEST_SCHEDULING_AVAILABLE = DIGEST_NOTIFICATIONS_SUPPORTED` and the channel, permission and schedule calls run on every iOS/Android build. `DigestContext` exposes `supported`, `schedulingAvailable`, `enabled`, `busy`, `error`, `infoNote`, `nextDigestAt`, `digestHour`, `setEnabled`, `setDigestHour`, `refreshSchedule`. Native channel/schedule failures are translated to `DigestSchedulingUnavailableError` (checked via `isDigestSchedulingUnavailableError`): the enabled preference is preserved, `nextDigestAt` clears, `runtimeInfoNote` shows the subtle note, and no raw Java error reaches `error`. `DigestProvider` (mounted inside `SafetyProvider` in `app/_layout.tsx`) watches auth + home profile + tasks + bills: loads prefs, exposes `supported`, `schedulingAvailable`, `enabled`, `busy`, `error`, `infoNote`, `clearError`, `nextDigestAt`, `setEnabled`, `refreshSchedule`. It cancels + clears scheduled ids on disable/nothing-actionable/permission loss, reschedules outside quiet hours when tasks/bills/enable change, and waits for tasks/budget loading to finish. `SettingsPreferencesCard` keeps the toggle usable on Android Expo Go, shows helper “Daily digest is on — preference saved.” when enabled, and renders `infoNote` as subtle secondary text (red `InlineError` only for genuine `error`). No remote push/streaks/per-item reminders.
- Full JSON export (`src/lib/exportRules.ts` + `src/lib/dataExport.ts`): `EXPORT_TABLE_KEYS` covers the 22 core tables (`profiles`, `home_profile`, `tasks`, `task_logs`, `calendar_events`, `budget_bills`, `expenses`, `notes`, `notebooks`, `consumables`, `documents`, `emergency_card`, `purchase_items`, `purchase_lists`, `jobs`, `work_shifts`, `maintenance_requests`, `lease_profiles`, `condition_logs`, `vehicles`, `id_cards`, `contacts`); `buildExportFilename` → `keepwell-export-YYYY-MM-DD.json`; `buildExportPayload` → `{ app: "Keepwell OS — Solo OS", schema_version: 1, exported_at, user: { id, email }, counts, data }` (every table always an array); `serializeExportPayload` pretty JSON. `fetchAllUserData(userId)` reads every table user-scoped; `exportAllUserData(userId, email)` triggers a Blob download on web and on native writes JSON to `Paths.cache` with `expo-file-system` then `Sharing.shareAsync` (`application/json`, `public.json`), falling back to returning the file path. Vault files and avatar binaries are exported as metadata/paths only. `feedback` rows are not part of the JSON export.
- Dependencies added: `expo-notifications` ~58.1.12, `expo-image-picker` ~58.0.10, `expo-file-system` ~58.0.18 (SDK 58 compatible via `npx expo install`); `app.json` plugins include `expo-notifications` and `expo-image-picker` (`photosPermission`). Web export bundles all routes; web does not support the daily digest toggle.

---

### Batch 3 (v1.9.0) — `src/lib/regionalTypes.ts` + `src/lib/expenseRules.ts` + `src/lib/incomeRules.ts` + `src/lib/incomeEntries.ts` + `src/lib/contactImportRules.ts` + `src/lib/contactImport.ts`
- **Regional types (`regionalTypes.ts`, pure):** `COUNTRY_OPTIONS` (CA, US, GB, AU, IE, NL, SE, NO, DK, FI), `DEFAULT_COUNTRY_CODE = "CA"`, `normalizeCountryCode` (blank → CA, `UK` → `GB`), `isKnownCountry`, `getCountryLabel`, `getCountryOptions`; `ID_CARD_TYPE_LABELS` (13), `DOCUMENT_TYPE_LABELS` (24), `isIdCardType` / `isDocumentType`, `getIdCardTypeLabel` / `getDocumentTypeLabel`, and `getRegionalIdCardTypeOptions(countryCode, current)` / `getRegionalDocumentTypeOptions(countryCode, current)` (country-ordered chips; legacy stored values are appended before `other`). `vaultRules` re-exports the document labels; `idCardRules` the ID labels; `DOCUMENT_TYPE_OPTIONS` derives from the doc label map.
- **Expense rules (`expenseRules.ts`, pure):** `EXPENSE_CATEGORY_PRESETS` (17) / `BILL_CATEGORY_PRESETS`, `getExpenseCategoryOptions(current)` / `getBillCategoryOptions` (presets + a saved custom value as a chip), `EXPENSE_STATUS_FILTER_OPTIONS`, `EXPENSE_RANGE_OPTIONS`, `ExpenseFilterState` / `DEFAULT_EXPENSE_FILTER`, `isExpenseFilterActive`, `countActiveExpenseFilters`, `addDaysIso`, `getExpenseDateRangeBounds(range, todayIso, from, to)` (today / 7d / 30d / month / year / custom, swapped bounds fixed), `filterExpenses(expenses, filter, todayIso)` (status via `isPlannedExpense`, category case-insensitive or `uncategorised`, inclusive ISO bounds, newest first), `summarizeExpenses` (integer-cent purchased vs planned totals), `getExpenseCategoriesInUse`, `getExpenseCategoryFilterOptions`, `buildExpenseEditDraft(expense, todayIso)` (new drafts start `planned`). Quick Create **expense default = Planned** — `BudgetContext` only deducts Current Funds for purchased rows.
- **Pay cycles (`workRules.ts`):** `getPayCycleForJob(job, todayIso)` (weekly 7d / biweekly 14d / monthly prev-payday+1 → payday / semi-monthly 1st–15th & 16th–end; unanchored jobs fall back to the calendar period), `shiftPayCycle(job, cycle, delta)` (anchored cycles step the payday — `stepPreviousPayday` walks back), `isPayCycleCurrent`, `selectShiftsInPayCycle`, `summarizePayCycle` (salary / hourly / per-shift gross → tax + % + fixed deductions → net, fixed deductions scaled by `getPayPeriodsPerYear`). Wired in `ShiftPayCycleSection` (current + previous cycles per job).
- **Other income:** `incomeRules.ts` (`OTHER_INCOME_CATEGORY_OPTIONS`, `getOtherIncomeCategoryLabel`, `getIncomeEntriesForMonth`, `sumIncomeEntries`, `buildIncomeSummary`, `selectRecentIncomeEntries`, `buildNewIncomeDraft` / `buildIncomeDraft`, `validateIncomeDraft`), `incomeEntries.ts` (user-scoped row-verified CRUD), `WorkContext.incomeEntries` + `createIncomeEntry` / `updateIncomeEntry` / `deleteIncomeEntry`, `OtherIncomeSection` + `IncomeEntryFormModal`. `exInRules.buildExInSummary` accepts `incomeEntries` and adds `thisMonthOtherIncome` / `lastMonthOtherIncome` + the `"other"` `lastMonthIncomeSource`.
- **Contacts (v1.9.0):** `contactRules` — structured address fields (`address_unit` / `city` / `region` / `postal_code` / `country_code`, validated lengths + `COUNTRY_OPTIONS`) and `socialLinks` (`SOCIAL_PLATFORM_OPTIONS`, `MAX_CONTACT_SOCIAL_LINKS = 8`, `createSocialLink`, `normalizeSocialLinks`), `formatContactAddress`, `formatContactSocials`; search spans the new fields. `contactImportRules.ts` (pure): `parseVCards` (folded lines, escaped values, FN/N/ORG/TEL/EMAIL/ADR/URL/X-SOCIALPROFILE/NOTE), `decodeVCardBytes` (UTF-8, BOM-aware), `buildDeviceCandidate`, `getContactMatchKeys` / `markDuplicateCandidates`, `selectCandidatesToImport`; `contactImport.ts` — `importContactsFromDevice` (`expo-contacts` `Contact.getAllDetails`, native only) and `importContactsFromVcfFile` (`expo-document-picker` + `readPickedFileBytes`).
- **Tablets:** `app.json` keeps `supportsTablet: true` + `orientation: "portrait"`; `app/_layout.tsx` locks `PORTRAIT` at runtime on native via `expo-screen-orientation` (best effort, skipped on web).

### Docs & Help (v1.14.1) — `src/lib/docsContent.ts` + `app/docs.tsx`
- `DocsTopic { key, title, icon, summary, bullets, steps? }` — 31 topics across 5 sections (`Start here`, `Home & renting`, `Records`, `Account & app`, `Common tasks`). `summary` is a one-line description, `bullets` are short scannable lines, `steps` is the optional numbered how-to kept for the Common tasks topics. `countDocsTopics()` is unchanged.
- `app/docs.tsx` renders one `AccordionCard` per section (first section open), then per topic: icon + title, the one-line summary, bullet rows (`•`), then the numbered steps.
- Copy rule: the create button is always "the + button" — no colour adjective (the stale "green +" strings are gone from the docs and from the empty states).

### Product analytics & OTA updates (v1.14.0)
- **Analytics (`src/lib/analyticsRules.ts` pure + `src/lib/analytics.ts` + `src/context/AnalyticsContext.tsx`):** opt-out model (`DEFAULT_ANALYTICS_ENABLED = true`, device key `keepwell:analytics:v1`, legacy `hearth:analytics:v1` fallback). One anonymous PostHog client (`new PostHog(EXPO_PUBLIC_POSTHOG_API_KEY, options)` + `<PostHogProvider client={…} autocapture={false}>`), `disabled: __DEV__ || !configured`, `captureAppLifecycleEvents: false`, `enableSessionReplay: false`, `personProfiles: "never"`, `before_send: sanitizeAnalyticsEvent`. Never calls `identify()`. Allowlisted events only: `app_opened` (`platform`), `screen_viewed` (`screen` = router pathname, no params), `sign_in_completed` / `sign_up_completed` (`method: email|google`), `onboarding_completed` (`replay`), `account_deleted`, `data_exported` (`format: json|pdf|csv`), `feedback_submitted` (`category`). `before_send` drops any non-allowlisted event, strips `$set` / `$set_once` / `$ip`, keeps PostHog `$…` metadata + allowlisted primitive props. Toggling off calls `optOut()` and gates every capture; nothing is sent. No key ⇒ no client, nothing sent, toggle shows "Not configured in this build".
- **OTA update check (`src/lib/updateRules.ts` pure + `src/lib/updateCheck.ts`):** web / `__DEV__` / `Updates.isEnabled === false` → `unavailable` ("Update checks run in installed store builds."); otherwise `checkForUpdateAsync()` → `up_to_date` or `fetchUpdateAsync()` → `ready_to_reload` (UI offers **Reload now** → `reloadAsync()` / **Later**); thrown errors → `error` with an inline retry. Statuses: `up_to_date`, `update_available`, `ready_to_reload`, `unavailable`, `error`.

---

## Task Rules
1. **Read PROJECT_SPEC.md, STATE.md, and CONTRACTS.md at the start of every task.**
2. **Update STATE.md before finishing** (mark current chunk complete, next chunk in progress, note blockers/next steps).
3. Commit messages must follow the tag rule from PROJECT_SPEC.md.
