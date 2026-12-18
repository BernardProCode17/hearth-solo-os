# Hearth — Solo OS | Chunk State

## Current Focus
[C2] Nav Shell & Design System — In Progress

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

## Known Issues / Blockers
- Migration `001_initial_schema.sql` has NOT been applied to a live Supabase project (no project/CLI configured here) — apply via Supabase SQL editor or `supabase db push` once a project exists.
- App fails fast at launch until `.env` defines `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (copy `.env.example`).
- Vault `documents` Storage bucket + `storage.objects` RLS policies are deferred to [C9].
- Pre-existing trailing-newline-only diffs on some [C0] files were left untouched/unstaged (CRLF noise).

## Next Step
Start [C2] Nav Shell & Design System (bottom tabs Today/Plan/QuickCreate/Budget/More, stack routes Onboarding/Supplies/Vault/Safety/Notes/Settings/Profile per CONTRACTS.md; no feature data wiring yet).

---

## Chunk Status

| Chunk | Name | Status |
|-------|------|--------|
| [C0] | Repo & Tokens | Done |
| [C1] | Auth & 11-Table DB Schema | Done |
| [C2] | Nav Shell & Design System | In Progress |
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

