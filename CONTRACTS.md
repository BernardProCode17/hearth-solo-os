# Hearth — Solo OS | Contracts

## Shared Contract Rule
**Never rename tables, columns, or route names without updating this file first.**

---

## Supabase Tables (11 tables, all scoped by `user_id` with RLS)

| Table | Purpose |
|-------|---------|
| `profiles` | User profile: name, email, phone, address, avatar, emergency default contact |
| `home_profile` | Home type, laundry setup, pets, preferences |
| `tasks` | Tasks with energy level, recurrence, due dates, completion |
| `task_logs` | Log entries for task completions |
| `calendar_events` | Calendar events (non-task) with date/time, notes |
| `budget_bills` | Recurring bills with amount, due day, category, paid status |
| `expenses` | One-off expenses with amount, category, date, note |
| `notes` | Searchable reference notes |
| `consumables` | Supplies/inventory items with quantity, restock threshold |
| `documents` | Vault documents: metadata, storage path, type |
| `emergency_card` | Medical/allergies, emergency contacts, pet care, entry notes |

---

## Navigation Routes

### Bottom Tab Routes (5)
1. `Today` — Today screen
2. `Plan` — Plan (Tasks / Calendar views)
3. `QuickCreate` — Quick Create Bottom Sheet (FAB center)
4. `Budget` — Budget screen
5. `More` — More hub

### Stack Routes (7)
- `Onboarding` — Onboarding Home Setup
- `Supplies` — Supplies screen
- `Vault` — Vault screen
- `Safety` — Safety & ICE Card
- `Notes` — Notes screen
- `Settings` — Settings screen
- `Profile` — Profile sub-page

---

## Task Rules
1. **Read PROJECT_SPEC.md, STATE.md, and CONTRACTS.md at the start of every task.**
2. **Update STATE.md before finishing** (mark current chunk complete, next chunk in progress, note blockers/next steps).
3. Commit messages must follow the tag rule from PROJECT_SPEC.md.
