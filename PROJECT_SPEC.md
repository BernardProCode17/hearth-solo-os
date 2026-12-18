# Hearth — Solo OS
**Your solo home running on autopilot**

---

## Target User
Solo renters / first-time solo dwellers (single-person household).

---

## Stack
- React Native + Expo SDK 58 + TypeScript (React Native 0.88 · React 19.3 · TypeScript 6)
- Expo Router 58
- Supabase (Auth, Postgres, Storage)
- NativeWind / Gluestack UI (NativeWind 4.2 · Tailwind CSS 3)
- Expo Notifications

---

## Design System (from finalized Stitch UI)

### Visual Language
Clean minimal utilitarian UI (Things 3 / Linear style, no gradients or glassmorphism).

### Colors
| Role | Hex |
|------|-----|
| Primary | #2563EB |
| Primary Soft | #EFF6FF |
| Success | #16A34A |
| Warning | #D97706 |
| Error | #DC2626 |
| Surface | #FFFFFF |
| Surface Secondary | #F8FAFC |
| Border | #E2E8F0 |
| Border Strong | #CBD5E1 |
| Text Primary | #0F172A |
| Text Secondary | #475569 |

### Typography
Font: **Inter**

### Defaults
- Currency: **CAD**

---

## All 13 Screens

1. **Onboarding — Home Setup** — 3-step: home type, laundry, pets → seeds tasks & supplies
2. **Today** — Low/Medium/High energy filter, daily tasks, next upcoming bill, gear icon → Settings
3. **Quick Create Bottom Sheet** — centered blue + FAB: New Task, New Event, New Expense/Bill, New Note, Add Supply/Document
4. **Supplies** — tap-to-restock consumables, `< More` back link
5. **Vault** — home documents, search, add, `< More` back link
6. **Safety & ICE Card** — medical/allergies, emergency contacts, pet care, entry notes, PDF export, `< More` back link
7. **Plan — Tasks View** — Today, Upcoming, Recurring, energy filter
8. **Plan — Calendar View** — monthly grid w/ dot indicators, agenda list of tasks/events/bills
9. **Budget** — CAD summary card Income/Spent/Remaining, Upcoming Bills w/ Mark Paid → green Paid badge, Recent Expenses
10. **Notes** — searchable reference notes, `+ New`, `< More` back link
11. **More** — hub for Supplies, Notes, Vault, Safety & ICE Card, gear icon → Settings
12. **Settings** — Profile card, Home Setup toggles, Preferences: Quiet Hours, Default Energy, CAD currency, Start of Week, Data & Safety, Cloud Sync, Sign Out — must include `< Back` arrow and hidden bottom tab bar matching Profile
13. **Profile sub-page** — `< Settings` back link, photo, name, email, phone, address, emergency default contact, Save Changes, hidden tab bar

---

## Out of Scope for v1
- IoT / smart home alerts
- Bank-sync budgeting
- Recipe engines
- WatermelonDB sync
- Paywalling safety/ICE

---

## Commit Tag Rule
Prefix every chunk commit with **[C0]** through **[C10]**.
