-- ============================================================
-- Hearth — Solo OS | 015_ids_and_contacts.sql
--
-- v1.4 Digital ID Cards & Contact Book:
-- - id_cards: wallet of personal ID documents (passport, driver's licence,
--   health card, national ID, student ID, other). Document numbers are stored
--   in the row but MASKED by default in the UI (tap-to-reveal). Front/back
--   scans are stored ONLY as private `vault` Storage object paths
--   (`<auth.uid()>/...` folder RLS from 004/006, strict 6-MIME / 20 MB
--   allowlist, signed URLs only - never public URLs, never cached publicly).
-- - contacts: personal contact book (people + services) with relationship,
--   phone, email, address, social handles, notes, and a favorite star.
-- RLS: both tables are own-rows-only (select/insert/update/delete with
-- auth.uid() = user_id). Additive / IF NOT EXISTS only.
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

create table if not exists public.id_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  card_type text not null
    check (card_type in ('passport', 'drivers_license', 'health_card', 'national_id', 'student_id', 'other')),
  label text not null check (char_length(trim(label)) > 0),
  holder_name text,
  document_number text,
  issuing_region text,
  issue_date date,
  expiry_date date,
  front_photo_path text,
  back_photo_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists id_cards_user_updated_idx
  on public.id_cards (user_id, updated_at desc);

create index if not exists id_cards_user_expiry_idx
  on public.id_cards (user_id, expiry_date);

drop trigger if exists id_cards_set_updated_at on public.id_cards;
create trigger id_cards_set_updated_at
  before update on public.id_cards
  for each row execute function public.set_updated_at();

alter table public.id_cards enable row level security;

drop policy if exists "id_cards_select_own" on public.id_cards;
create policy "id_cards_select_own" on public.id_cards
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "id_cards_insert_own" on public.id_cards;
create policy "id_cards_insert_own" on public.id_cards
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "id_cards_update_own" on public.id_cards;
create policy "id_cards_update_own" on public.id_cards
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "id_cards_delete_own" on public.id_cards;
create policy "id_cards_delete_own" on public.id_cards
  for delete
  to authenticated
  using (auth.uid() = user_id);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) > 0),
  relationship text not null default 'other'
    check (relationship in ('family', 'friend', 'landlord', 'emergency', 'service', 'work', 'other')),
  phone text,
  email text,
  address text,
  social_handles text,
  notes text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contacts_user_name_idx
  on public.contacts (user_id, full_name);

drop trigger if exists contacts_set_updated_at on public.contacts;
create trigger contacts_set_updated_at
  before update on public.contacts
  for each row execute function public.set_updated_at();

alter table public.contacts enable row level security;

drop policy if exists "contacts_select_own" on public.contacts;
create policy "contacts_select_own" on public.contacts
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "contacts_insert_own" on public.contacts;
create policy "contacts_insert_own" on public.contacts
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "contacts_update_own" on public.contacts;
create policy "contacts_update_own" on public.contacts
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "contacts_delete_own" on public.contacts;
create policy "contacts_delete_own" on public.contacts
  for delete
  to authenticated
  using (auth.uid() = user_id);
