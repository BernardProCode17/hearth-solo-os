-- ============================================================
-- Hearth — Solo OS | 008_purchase_list.sql
--
-- v1.1 Buying / Purchase List + Canada-wide regional tax settings.
-- - profiles gains future-proof regional tax columns (country, region,
--   currency code, tax-inclusive flag, optional custom rate override, and an
--   optional city label). Legacy home_profile.currency is left untouched.
-- - purchase_items: planned/bought purchases (separate from Supplies, which
--   tracks what the user already owns) with optional links to a Supply
--   (consumables) and the Expense logged when marked bought.
-- RLS: every row is scoped to auth.uid() = user_id (select/insert/update/delete).
-- Additive only — existing tables keep their shape.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

alter table public.profiles
  add column if not exists country_code text not null default 'CA',
  add column if not exists region_code text not null default 'BC',
  add column if not exists currency_code text not null default 'CAD',
  add column if not exists tax_inclusive boolean not null default false,
  add column if not exists custom_tax_rate numeric
    check (custom_tax_rate is null or (custom_tax_rate >= 0 and custom_tax_rate <= 1)),
  add column if not exists city_label text;

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  category text not null default 'grocery'
    check (category in ('grocery', 'household', 'personal', 'other')),
  quantity numeric not null default 1 check (quantity > 0),
  unit text,
  store_location text,
  estimated_price numeric check (estimated_price is null or estimated_price >= 0),
  actual_price numeric check (actual_price is null or actual_price >= 0),
  tax_exempt boolean not null default false,
  status text not null default 'planned' check (status in ('planned', 'bought')),
  notes text,
  linked_supply_id uuid references public.consumables (id) on delete set null,
  linked_expense_id uuid references public.expenses (id) on delete set null,
  purchased_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists purchase_items_user_status_idx
  on public.purchase_items (user_id, status, created_at desc);

drop trigger if exists purchase_items_set_updated_at on public.purchase_items;
create trigger purchase_items_set_updated_at
  before update on public.purchase_items
  for each row execute function public.set_updated_at();

alter table public.purchase_items enable row level security;

drop policy if exists "purchase_items_select_own" on public.purchase_items;
create policy "purchase_items_select_own" on public.purchase_items
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "purchase_items_insert_own" on public.purchase_items;
create policy "purchase_items_insert_own" on public.purchase_items
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "purchase_items_update_own" on public.purchase_items;
create policy "purchase_items_update_own" on public.purchase_items
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "purchase_items_delete_own" on public.purchase_items;
create policy "purchase_items_delete_own" on public.purchase_items
  for delete
  to authenticated
  using (auth.uid() = user_id);
