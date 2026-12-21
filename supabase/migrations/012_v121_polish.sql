-- ============================================================
-- Hearth — Solo OS | 012_v121_polish.sql
--
-- v1.2.1 polish:
-- - work_shifts: unpaid break minutes + left-early flag/minutes so paid
--   hours (and therefore gross/net pay) reflect breaks and early leaves.
-- - jobs: optional next scheduled / reminder date (calendar picker field).
-- - purchase_lists: user-created purchase lists ("Weekly Groceries",
--   "Apartment Setup", ...) with a list type, shared by Supplies ->
--   Purchase List and Budget -> Purchases.
-- - purchase_items: optional list_id (FK -> purchase_lists, set null on
--   delete so standalone single-item purchases still work), a denormalized
--   list_name label for display/filtering after a list is removed, and an
--   optional planned_date (target purchase date).
-- RLS: purchase_lists is own-rows-only (select/insert/update/delete) with
-- the standard auth.uid() = user_id policies. Additive / IF NOT EXISTS only.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

alter table public.work_shifts
  add column if not exists break_minutes integer not null default 0
    check (break_minutes >= 0),
  add column if not exists left_early boolean not null default false,
  add column if not exists left_early_minutes integer not null default 0
    check (left_early_minutes >= 0);

alter table public.jobs
  add column if not exists schedule_date date;

create table if not exists public.purchase_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  list_type text not null default 'grocery'
    check (list_type in ('grocery', 'household', 'personal', 'large_items', 'other')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists purchase_lists_user_created_idx
  on public.purchase_lists (user_id, created_at desc);

drop trigger if exists purchase_lists_set_updated_at on public.purchase_lists;
create trigger purchase_lists_set_updated_at
  before update on public.purchase_lists
  for each row execute function public.set_updated_at();

alter table public.purchase_lists enable row level security;

drop policy if exists "purchase_lists_select_own" on public.purchase_lists;
create policy "purchase_lists_select_own" on public.purchase_lists
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "purchase_lists_insert_own" on public.purchase_lists;
create policy "purchase_lists_insert_own" on public.purchase_lists
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "purchase_lists_update_own" on public.purchase_lists;
create policy "purchase_lists_update_own" on public.purchase_lists
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "purchase_lists_delete_own" on public.purchase_lists;
create policy "purchase_lists_delete_own" on public.purchase_lists
  for delete
  to authenticated
  using (auth.uid() = user_id);

alter table public.purchase_items
  add column if not exists list_id uuid references public.purchase_lists (id) on delete set null,
  add column if not exists list_name text,
  add column if not exists planned_date date;

create index if not exists purchase_items_list_idx
  on public.purchase_items (user_id, list_id, status);
