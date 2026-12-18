# Hearth — Solo OS | Chunk State

## Current Focus
[C3] Onboarding — Not Started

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

## Known Issues / Blockers
- Migration `001_initial_schema.sql` has NOT been applied to a live Supabase project (no project/CLI configured here) — apply via Supabase SQL editor or `supabase db push` once a project exists.
- App fails fast at launch until `.env` defines `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (copy `.env.example`).
- Vault `documents` Storage bucket + `storage.objects` RLS policies are deferred to [C9].
- Pre-existing trailing-newline-only diffs on some [C0] files were left untouched/unstaged (CRLF noise).
- Onboarding and auth gating are not wired yet: `/` always redirects to `/today`; `app/onboarding.tsx` and all feature screens are placeholders.
- `.expo/` (`types/router.d.ts`) and `expo-env.d.ts` are gitignored and generated by Expo CLI (`expo start` / `expo export`); typed routes now generate during export, so `npx tsc --noEmit` validates hrefs strictly when they exist.
- NativeWind `4.2.7` is the latest stable v4 (docs state SDK 57 support; v5 is still RC) — verified working on SDK 58 via `tsc` + web export; revisit when NativeWind v5 is stable.
- Native runtime not exercised in this environment (no Android/iOS emulator) — target is Expo Go SDK 58 on Android; New Architecture + Worklets are handled automatically by `babel-preset-expo` / Reanimated 4.

## Next Step
Start [C3] Onboarding — 3-step Home Setup (home type, laundry, pets) that seeds tasks & supplies, per PROJECT_SPEC.md/CONTRACTS.md (replace the placeholder `app/onboarding.tsx`).

---

## Chunk Status

| Chunk | Name | Status |
|-------|------|--------|
| [C0] | Repo & Tokens | Done |
| [C1] | Auth & 11-Table DB Schema | Done |
| [C2] | Nav Shell & Design System | Done |
| [C3] | Onboarding | Not Started |
| [C4] | Tasks & Today | Not Started |
| [C5] | Calendar & Agenda | Not Started |
| [C6] | Budget CAD | Not Started |
| [C7] | Quick Create FAB | Not Started |
| [C8] | Supplies & Notes | Not Started |
| [C9] | Vault & Safety/ICE | Not Started |
| [C10] | Settings, Profile & QA | Not Started |

---

**Update STATE.md at the end of every chunk.**

