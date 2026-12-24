-- ============================================================
-- Hearth — Solo OS | 022_batch3.sql
--
-- v1.9.0 — Batch 3 (additive / idempotent):
-- - vehicles.photo_path: optional private Vault photo (<uid>/vehicles/...)
-- - contacts: structured address (unit / city / region / postal_code /
--   country_code; street stays in `address`) + social_links jsonb array
-- - documents.doc_type + id_cards.card_type: expanded regional type sets
--   (UI ordering/labels live in src/lib/regionalTypes.ts)
-- - income_entries: jobless / other income (freelance, benefits, gift, rental,
--   investment, refund, other) feeding Work + Budget -> ExIn
-- Applied with `npx supabase db push --remote --yes`.
-- ============================================================

alter table public.vehicles
  add column if not exists photo_path text;

alter table public.contacts
  add column if not exists address_unit text,
  add column if not exists city text,
  add column if not exists region text,
  add column if not exists postal_code text,
  add column if not exists country_code text,
  add column if not exists social_links jsonb not null default '[]'::jsonb;

-- documents.doc_type: drop the old inline CHECK (whatever its name) and re-add
-- the expanded regional set.
do $$
declare c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and rel.relname = 'documents'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%doc_type%'
  loop
    execute format('alter table public.documents drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.documents
  add constraint documents_doc_type_check check (
    doc_type in (
      'id', 'lease', 'insurance', 'medical', 'pet', 'warranty', 'tax', 'other',
      'passport', 'drivers_licence', 'birth_certificate', 'marriage_certificate',
      'citizenship', 'immigration', 'health_card', 'benefits', 'pension', 'employment',
      'education', 'vehicle_registration', 'utility_bill', 'bank_statement', 'mortgage',
      'tenancy', 'council_tax'
    )
  );

-- id_cards.card_type: same treatment.
do $$
declare c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public'
      and rel.relname = 'id_cards'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%card_type%'
  loop
    execute format('alter table public.id_cards drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.id_cards
  add constraint id_cards_card_type_check check (
    card_type in (
      'passport', 'drivers_license', 'health_card', 'national_id', 'student_id', 'other',
      'photo_id', 'tax_card', 'residence_permit', 'medicare_card', 'military_id',
      'senior_card', 'transit_card'
    )
  );

-- Jobless / other income entries (v1.9.0).
create table if not exists public.income_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null check (char_length(trim(label)) > 0),
  category text not null default 'other'
    check (category in ('freelance', 'benefits', 'gift', 'rental', 'investment', 'refund', 'other')),
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  received_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists income_entries_user_date_idx
  on public.income_entries (user_id, received_on desc);

drop trigger if exists income_entries_set_updated_at on public.income_entries;
create trigger income_entries_set_updated_at
  before update on public.income_entries
  for each row execute function public.set_updated_at();

alter table public.income_entries enable row level security;

drop policy if exists "income_entries_select_own" on public.income_entries;
create policy "income_entries_select_own" on public.income_entries
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "income_entries_insert_own" on public.income_entries;
create policy "income_entries_insert_own" on public.income_entries
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "income_entries_update_own" on public.income_entries;
create policy "income_entries_update_own" on public.income_entries
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "income_entries_delete_own" on public.income_entries;
create policy "income_entries_delete_own" on public.income_entries
  for delete
  to authenticated
  using (auth.uid() = user_id);

comment on column public.vehicles.photo_path is 'Private vault Storage path for an optional vehicle photo (<uid>/vehicles/...).';
comment on column public.contacts.social_links is 'Multiple social handles/links: [{ id, platform, value }] (v1.9.0).';
comment on table public.income_entries is 'Jobless / other income entries (freelance, benefits, gift, rental, investment, refund, other) - v1.9.0.';
