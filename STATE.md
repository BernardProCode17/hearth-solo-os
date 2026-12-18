# Hearth — Solo OS | Chunk State

## Current Focus
[C1] Auth & 11-Table DB Schema — In Progress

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

## Known Issues / Blockers
None yet.

## Next Step
Start [C1] Auth & 11-Table DB Schema (Supabase setup, RLS-scoped tables per CONTRACTS.md).

---

## Chunk Status

| Chunk | Name | Status |
|-------|------|--------|
| [C0] | Repo & Tokens | Done |
| [C1] | Auth & 11-Table DB Schema | In Progress |

| [C2] | Nav Shell & Design System | Not Started |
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
