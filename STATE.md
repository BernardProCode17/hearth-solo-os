# Hearth — Solo OS | Chunk State

## Current Focus
[C5] Calendar & Agenda — Not Started

## Completed Chunks
- [C0] Repo & Tokens — Done
  - Files created/updated: `package.json`, `app.json`, `babel.config.js`, `metro.config.js`, `tsconfig.json`, `tailwind.config.js`, `global.css`, `nativewind-env.d.ts`, `.gitignore`, `app/_layout.tsx`, `app/index.tsx` (placeholder), `src/theme/tokens.ts`, `src/lib/formatCAD.ts`
  - Stack: Expo SDK 52 + TypeScript (strict) + Expo Router + NativeWind v4 (tailwindcss 3)
  - Inter font loaded (400/500/600/700 via `@expo-google-fonts/inter`) in root layout
  - Hearth colors and Inter font family defined in `tailwind.config.js` under `theme.extend`
  - `global.css` contains only Tailwind v3 directives; Tailwind v4 `@theme` syntax is not used
  - Hearth color and typography values mirrored in `src/theme/tokens.ts`
  - `formatCAD(amount)` helper added (en-CA, currency CAD)
  - `npx tsc --noEmit` passes

- [C1] Auth & 11-Table DB Schema — Done
  - Files created/updated: `src/lib/env.ts`, `src/lib/supabase.ts`, `src/context/AuthContext.tsx`, `src/types/contracts.ts`, `src/types/database.ts`, `supabase/migrations/001_initial_schema.sql`, `app/_layout.tsx` (wraps `<Stack>` in `<AuthProvider>`, no new screens), `.env.example`, `.gitignore` (`!.env.example`), `package.json`, `package-lock.json`, `CONTRACTS.md`, `STATE.md`
  - Deps added: `@supabase/supabase-js` ^2.120.1, `@react-native-async-storage/async-storage` 1.23.1, `react-native-url-polyfill` ^4.0.0
  - Supabase client: single shared `supabase` (`@/lib/supabase`), session persisted in AsyncStorage, `autoRefreshToken`/`persistSession` on, `detectSessionInUrl` off, AppState start/stop auto-refresh, typed with `Database` from `src/types/database.ts`
  - Auth: `AuthProvider` + `useAuth()` (`session`, `user`, `initializing`, `signInWithEmail`, `signUpWithEmail`, `signOut`, `resetPassword`; all return `AuthError | null`)
  - Schema: 11 tables (`profiles`, `home_profile`, `tasks`, `task_logs`, `calendar_events`, `budget_bills`, `expenses`, `notes`, `consumables`, `documents`, `emergency_card`) with FKs (`task_logs.task_id → tasks` cascade, `expenses.bill_id → budget_bills` set null, all `user_id → auth.users` cascade), CHECK enums, indexes, `set_updated_at()` triggers, `handle_new_user` provisioning trigger (profiles + home_profile + emergency_card), RLS enabled with select/insert/update/delete policies `auth.uid() = user_id`
  - Contracts: `src/types/contracts.ts` has `*Fields`/`*Row`/`*Insert`/`*Update` + enums + `TableContracts`/`TableName`/`RowOf`/`InsertOf`/`UpdateOf`; TS client verified typed (unknown column/table and missing required insert fields rejected)
  - `npx tsc --noEmit` passes

- [C2] Nav Shell & Design System — Done
  - Files created/updated:
    - Navigation: `app/_layout.tsx` (root Stack + `quick-create` modal + surface-secondary content bg), `app/index.tsx` (`<Redirect href="/today" />`), `app/(tabs)/_layout.tsx`, `app/(tabs)/today.tsx`, `app/(tabs)/plan.tsx`, `app/(tabs)/create.tsx`, `app/(tabs)/budget.tsx`, `app/(tabs)/more.tsx`, `app/quick-create.tsx`, `app/supplies.tsx`, `app/notes.tsx`, `app/vault.tsx`, `app/safety.tsx`, `app/onboarding.tsx`, `app/settings/index.tsx`, `app/settings/profile.tsx`
    - UI primitives: `src/components/ui/Card.tsx`, `Badge.tsx`, `EnergyPill.tsx`, `ScreenHeader.tsx`, `EmptyState.tsx`, `index.ts` (barrel)
    - Navigation components/helpers: `src/components/navigation/QuickCreateButton.tsx`, `src/components/navigation/SettingsGearButton.tsx`, `src/lib/cn.ts`, `src/lib/navigation.ts` (`goBackOr(fallback)`)
    - Config/deps: `tailwind.config.js` (weight-specific Inter families `font-inter-regular/medium/semibold/bold` synced to `hearthTokens.fonts`), `package.json` (removed `"type": "module"`, added `expo-asset` ~11.0.5 + `query-string` ^7.1.3), `app.json` (`expo-asset` config plugin), `package-lock.json`
    - Docs: `CONTRACTS.md` (route paths + back-button rules), `STATE.md`
  - 5-tab bar (`app/(tabs)/_layout.tsx`): Today / Plan / centered big blue + (`QuickCreateButton` → `/quick-create` modal) / Budget / More; Ionicons, Inter Medium labels, Hearth tints
  - Exact back-button rules: Today + More have top-right gear → `/settings`; Supplies/Notes/Vault/Safety have top-left `< More` → `/more`; Settings (`/settings`, root Stack so tab bar hidden) has top-left `< Back` returning to previous screen (Today or More, fallback `/today`); Profile (`/settings/profile`, root Stack, tab bar hidden) has top-left `< Settings` → `/settings`
  - Stack screens use `ScreenHeader` (safe-area top inset, optional `‹ Label` back link, title row, right slot); all tab/stack screens are placeholders via `EmptyState` (no feature data wiring yet; Quick Create placeholder sheet lists the 5 future actions with "Soon" badges)
  - UI primitives: `Card` (flat bordered surface, optional pressable), `Badge` (neutral/primary/success/warning/error tones), `EnergyPill` (low/medium/high using `EnergyLevel`, optional pressable/selected for future energy filters), `ScreenHeader`, `EmptyState` (optional action button)
  - Verified: `npx tsc --noEmit` passes; `npx expo export --platform web` bundles all routes cleanly (temp output removed); static audit of every href/back link
  - Dependency fixes found during C2 verification: [C0] `"type": "module"` broke CJS `metro.config.js`/`babel.config.js` (removed); `expo-asset` was nested under `expo/node_modules` so Metro couldn't resolve it from root (added direct dep + plugin); `expo-router@4.0.22` fork requires `query-string` but omits it from deps (added `query-string@^7.1.3`, CJS)
  - SDK 58 upgrade (maintenance commit tagged [C2]): Expo SDK 52 → **Expo SDK 58** (`expo@58.1.4`, `expo-router@58.1.1`, React Native `0.88.2`, React `19.3.0`, TypeScript `6.0.3`, `@types/react@19.3.4`, `@expo/vector-icons@15.1.1` (added explicitly because it is no longer bundled with `expo`), `@expo-google-fonts/inter@0.4.3`, `expo-asset@58.0.21`, `expo-constants@58.0.16`, `expo-font@58.0.12`, `expo-linking@58.0.17`, `expo-status-bar@58.0.6`, `@expo/metro-runtime@58.0.19`, `@react-native-async-storage/async-storage@2.2.0`, `react-native-gesture-handler@3.3.0`, `react-native-reanimated@4.7.1` + `react-native-worklets@0.13.3`, `react-native-safe-area-context@5.11.1`, `react-native-screens@4.31.0`, `react-native-web@0.21.4`, `nativewind@4.2.7`); removed `query-string` (only needed by expo-router 4)
  - SDK 58 config changes: `babel.config.js` now uses `[["babel-preset-expo", { jsxImportSource: "nativewind" }], "nativewind/babel"]` per NativeWind 4.2.7 docs (babel-preset-expo auto-adds `react-native-worklets/plugin`, so the manual `react-native-reanimated/plugin` was removed); `metro.config.js` and `tailwind.config.js` unchanged and valid for SDK 58; `tsconfig.json` removed deprecated `baseUrl` and uses relative `./src/*` path for TypeScript 6 (Expo CLI also synced `.expo/types/**/*.ts` + `expo-env.d.ts` includes); `package.json` script `tsc` renamed to `typecheck` (expo-doctor `.bin` conflict); `app.json` `android.package` → `com.hearth.soloos` (hyphen failed Expo config schema); `app/(tabs)/_layout.tsx` tab icon helper now handles React Navigation 7's `ColorValue | null` tint type; `.gitignore` synced by Expo CLI (`expo-env.d.ts`)
  - SDK 58 verification: `npx expo-doctor` → 20/20 checks passed; `npx tsc --noEmit` passes with generated typed routes (`.expo/types/router.d.ts` includes `/today`, `/plan`, `/budget`, `/more`, `/supplies`, `/notes`, `/vault`, `/safety`, `/settings`, `/settings/profile`, `/quick-create`, `/onboarding`); `npx expo export --platform web` bundles all route chunks cleanly (temp output removed)

- [C3] Onboarding — Done
  - Files created/updated: `app/onboarding.tsx` (placeholder replaced), `app/index.tsx` (onboarding gate), `src/lib/onboarding.ts`, `src/lib/onboardingSeedPlan.ts`, `src/components/ui/SelectableCard.tsx`, `src/components/ui/index.ts`, `supabase/migrations/002_seed_idempotency.sql`, `CONTRACTS.md`, `STATE.md`
  - Wizard (`app/onboarding.tsx`, Screen #1): 3 steps — home type (`HomeType`), laundry (`LaundrySetup`), pets (No pets / I have pets + optional name, Cat/Dog/Other species chips, add/remove list persisted as `PetInfo[]` with `care_notes: null`); step counter + 3-segment progress bar, Back/Next footer, `KeyboardAvoidingView` for the pet name input, inline error banner with retry, in-flight spinner; finishing calls `completeOnboarding(userId, selection)` then `router.replace("/today")`; signed-out state shows a sign-in-required `EmptyState` (no auth route added)
  - Persistence/seeder (`src/lib/onboarding.ts`): `fetchHomeProfile(userId)`; `completeOnboarding(userId, selection)` upserts `home_profile` on `user_id` (`home_type`, `laundry_setup`, `has_pets`, `pets`), runs the seeder, then sets `onboarding_completed = true` last so a failed seed stays re-runnable
  - Starter catalog (`src/lib/onboardingSeedPlan.ts`, pure, zero runtime deps): core tasks (dishes, counters, trash, floors, bathroom, sheets) + home-type tasks (smoke/CO always; balcony, strata fees, yard/exterior, gutters/roof, shared walls) + laundry tasks (`Do laundry` + in-unit cleaning / building booking / laundromat trip; `none` = no laundry tasks or consumables) + pet tasks (food/water & bowls always; scoop litter for cats; walk dog for dogs) and consumables (toilet paper, paper towels, dish/hand soap, all-purpose cleaner + laundry/pet items); seeded tasks use `is_seeded: true`, `category` set, local `YYYY-MM-DD` `due_date` offsets (daily 0, weekly 2–5, monthly 7–21); plans deduped by normalized title/name
  - Duplicate-seed safety: seeder reads existing seeded titles (`tasks.is_seeded = true`) and consumable names, calls `computeMissingStarterRows`, and inserts only the diff; re-diffs on `23505` conflicts (max 3 attempts); `002_seed_idempotency.sql` adds partial UNIQUE `tasks (user_id, title) WHERE is_seeded` and UNIQUE `consumables (user_id, name)` (documented in CONTRACTS.md)
  - Entry gate (`app/index.tsx`): signed-in users with `onboarding_completed = false` → `/onboarding`, otherwise `/today`; signed-out/query-error fallback stays `/today`; onboarding completion replaces to `/today`
  - UI primitive: `SelectableCard` (radio-style pressable option card with icon + selected check, exported from `@/components/ui`)
  - Verified: `npx tsc --noEmit` passes; temporary Node 24 script exercised `buildStarterSeedPlan` + `computeMissingStarterRows` (3 idempotent reruns → 0 new rows, case/whitespace-normalized diff, additive selection change, 80 home/laundry/pet combos duplicate-free, local-date offset check; temp script deleted); `npx expo export --platform web` bundles all routes including `onboarding` (temp output removed)
  - Follow-up (redirect + dev test access): diagnosed `/` landing on Today — signed-out users were routed to Today (`!user → today`), a missing `home_profile` row was treated as complete (`profile && !profile.onboarding_completed`), gate query errors were swallowed, `/today` had no guard, and `completeOnboarding` never verified the final update matched a row. Fix: new `src/context/OnboardingContext.tsx` (`OnboardingProvider` + `useOnboarding()` with `status: loading | signed-out | incomplete | complete | error`, `profile`, `errorMessage`, `refresh()`, `markCompleted()`; `incomplete` = missing row OR `onboarding_completed = false`) mounted in `app/_layout.tsx`; `app/index.tsx` now routes signed-out → `/sign-in`, incomplete → `/onboarding`, complete → `/today`, error → retry UI + Continue to Today; `app/(tabs)/_layout.tsx` repeats the guard (incomplete → `/onboarding`, signed-out → `/sign-in` outside `__DEV__`); new `app/sign-in.tsx` auth gate (email sign in / create account via `AuthContext`, `__DEV__`-only "Preview onboarding" button); `app/onboarding.tsx` runs guest preview in `__DEV__` (banner, no Supabase writes) and calls `markCompleted()` + `router.replace("/today")` on finish; `completeOnboarding` now verifies `onboarding_completed === true` via `.update(...).select(...).maybeSingle()`. Typed route `/sign-in` regenerated via web export; `npx tsc --noEmit` passes

- [C4] Tasks & Today — Done
  - Files created/updated: `src/lib/taskRules.ts`, `src/lib/tasks.ts`, `src/context/TasksContext.tsx`, `src/components/tasks/TaskItem.tsx`, `src/components/tasks/EnergyFilterBar.tsx`, `src/components/today/NextBillSlot.tsx`, `src/components/ui/InlineError.tsx`, `src/components/ui/SegmentedControl.tsx`, `src/components/ui/index.ts`, `app/(tabs)/today.tsx`, `app/(tabs)/plan.tsx`, `app/_layout.tsx` (wraps `<Stack>` in `TasksProvider`), `CONTRACTS.md`, `STATE.md`
  - Pure task rules (`src/lib/taskRules.ts`, zero runtime deps): local ISO date helpers + month-end clamp (`addDaysIso`, `addMonthsIso`, `getCompletedLocalDate`), `advanceDueDate` (none/daily/weekly/monthly from the later of due date and today), `getCompletionTransition`, `matchesEnergyFilter`, `selectTodayTasks` (active + completedToday), `selectUpcomingTasks`, `selectRecurringTasks`, `countPlanSegments`, due/recurrence labels, `EnergyFilter` + `PlanSegment` types
  - Data access (`src/lib/tasks.ts`): `fetchTasks`, `createTask` (defaults energy medium / recurrence none / `is_seeded: false`, trimmed non-empty title), `updateTask` (only provided fields), `deleteTask` (verifies row; `task_logs` cascade via FK), `toggleTaskCompletion` (inserts `task_logs` row first, then updates task; deletes the log if the task update fails), `getTaskErrorMessage`; all writes scoped by `user_id` with `.select(...).maybeSingle()` row verification
  - Completion semantics: non-recurring completes → `completed=true, completed_at=now` (toggle back clears without logging); recurring completes → logs the occurrence, advances `due_date` (daily +1d, weekly +7d, monthly +1 month), stays `completed=false` for the next cycle
  - Shared context (`TasksProvider` / `useTasks()`): loads when onboarding `status === "complete"` and a user is signed in; exposes `tasks`, `loading`, `refreshing`, `error`, `actionError`, `clearActionError`, `pendingIds`, `refresh`, `createTask`, `updateTask`, `deleteTask`, `toggleTask`; pending-id ref guard against double taps; guest preview stays empty
  - UI: `TaskItem` (accessible checkbox + pending spinner, strikethrough when done, EnergyPill, overdue-toned due label, recurrence badge, category/notes), `EnergyFilterBar` (All + Low/Medium/High pills, single-select with tap-again reset), `SegmentedControl` UI primitive, `InlineError` UI primitive, `NextBillSlot` placeholder reserved for [C6]
  - Today (#2): date line, energy filter, active tasks due today/overdue/undated + "Done today" group with completion toggles, filtered-empty state with "Show all", pull-to-refresh, error banners, `NextBillSlot` below tasks, gear → Settings preserved
  - Plan — Tasks View (#7): energy filter + Today/Upcoming/Recurring segmented tabs with counts, shared TaskItem rows and toggles, per-segment empty states, pull-to-refresh, error banners
  - Verified: `npx tsc --noEmit` passes; temporary Node 24 script exercised `taskRules.ts` (date math + month-end/leap clamps, recurring advancement incl. overdue/future/null/none, completion transitions, case-normalized completed-today detection, Today/Upcoming/Recurring segments + energy filters + counts + sorting, labels; script deleted); `npx expo export --platform web` bundles all routes/tabs cleanly (temp output removed)

## Known Issues / Blockers
- Migrations `001_initial_schema.sql` and `002_seed_idempotency.sql` have NOT been applied to a live Supabase project (no project/CLI configured here) — apply via Supabase SQL editor or `supabase db push` once a project exists. Without `002`, the seeder still diffs before inserting (sequential duplicates are prevented) but lacks the DB-level unique indexes for concurrent runs.
- App fails fast at launch until `.env` defines `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (copy `.env.example`).
- Vault `documents` Storage bucket + `storage.objects` RLS policies are deferred to [C9].
- Pre-existing trailing-newline-only diffs on some [C0] files were left untouched/unstaged (CRLF noise).
- Auth gate `/sign-in` (email sign in / create account) was added as a non-feature route beyond the 13 screens. If Supabase "Confirm email" is enabled, `signUpWithEmail` succeeds without a session until the address is confirmed — use the `__DEV__` "Preview onboarding" button to test the wizard without an account (guest preview never writes to Supabase and `/sign-in` is shown again on restart since no session is persisted).
- `.expo/` (`types/router.d.ts`) and `expo-env.d.ts` are gitignored and generated by Expo CLI (`expo start` / `expo export`); typed routes now generate during export, so `npx tsc --noEmit` validates hrefs strictly when they exist.
- NativeWind `4.2.7` is the latest stable v4 (docs state SDK 57 support; v5 is still RC) — verified working on SDK 58 via `tsc` + web export; revisit when NativeWind v5 is stable.
- Native runtime not exercised in this environment (no Android/iOS emulator) — target is Expo Go SDK 58 on Android; New Architecture + Worklets are handled automatically by `babel-preset-expo` / Reanimated 4.
- Task create/edit/delete UI is not built yet: `useTasks()` exposes `createTask` / `updateTask` / `deleteTask` (typed against `Database` with row-return verification) for Quick Create [C7]; Today/Plan currently offer completion toggles only. Live authenticated CRUD + `task_logs` inserts were not exercised here (no session credentials in this environment).
- Guest onboarding preview has no session, so Today/Plan show empty states; `NextBillSlot` is a placeholder until Budget wires the next bill in [C6].

## Next Step
Start [C5] Calendar & Agenda — Plan Calendar View (#8): monthly grid with dot indicators plus an agenda list of tasks/events/bills, per PROJECT_SPEC.md/CONTRACTS.md.

---

## Chunk Status

| Chunk | Name | Status |
|-------|------|--------|
| [C0] | Repo & Tokens | Done |
| [C1] | Auth & 11-Table DB Schema | Done |
| [C2] | Nav Shell & Design System | Done |
| [C3] | Onboarding | Done |
| [C4] | Tasks & Today | Done |
| [C5] | Calendar & Agenda | Not Started |
| [C6] | Budget CAD | Not Started |
| [C7] | Quick Create FAB | Not Started |
| [C8] | Supplies & Notes | Not Started |
| [C9] | Vault & Safety/ICE | Not Started |
| [C10] | Settings, Profile & QA | Not Started |

---

**Update STATE.md at the end of every chunk.**

