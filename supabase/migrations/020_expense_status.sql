-- ============================================================
-- Hearth — Solo OS | 020_expense_status.sql
--
-- v1.8.0 — Budget → New Expense/Bill "Planned | Purchased":
-- - expenses.status text not null default 'purchased' with CHECK
--   ('planned' | 'purchased'). Existing rows default to 'purchased' (already
--   spent). A 'planned' expense is an upcoming / not-yet-paid expense: it is
--   excluded from actual spend totals (ExIn, monthly summaries) and from
--   Current Funds, and it counts in Fund → Planned Spend instead. Marking it
--   purchased flips the status and deducts Current Funds once.
-- Additive / idempotent only. No RLS changes (own-row policies cover the
-- table). Applied with `npx supabase db push --remote --yes`.
-- ============================================================

alter table public.expenses
  add column if not exists status text not null default 'purchased';

alter table public.expenses
  drop constraint if exists expenses_status_check;

alter table public.expenses
  add constraint expenses_status_check check (status in ('planned', 'purchased'));

create index if not exists expenses_user_status_idx
  on public.expenses (user_id, status);

comment on column public.expenses.status is
  'planned = not spent yet (counts in Fund Planned Spend, no Current Funds deduction); purchased = actual spend.';
