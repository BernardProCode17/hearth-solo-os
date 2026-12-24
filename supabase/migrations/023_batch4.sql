-- ============================================================
-- Hearth — Solo OS | 023_batch4.sql
--
-- v1.10.0 — Batch 4 (additive / idempotent):
-- - home_profile.theme: light-mode theme key (linen | soft_linen |
--   muted_sage | paper) — mirrored from the device AsyncStorage value.
-- - support_tickets: Feedback -> Email support ticket log. RLS allows
--   authenticated users to INSERT and SELECT only their own rows — no
--   update, no delete, no anon policies (support status is staff-side).
-- Applied with `npx supabase db push --remote --yes`.
-- ============================================================

alter table public.home_profile
  add column if not exists theme text not null default 'linen';

comment on column public.home_profile.theme is
  'Light-mode theme key (linen | soft_linen | muted_sage | paper) — v1.10.0 App settings; the device AsyncStorage value is the source of truth and this mirrors it.';

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reference text not null check (char_length(trim(reference)) > 0),
  subject text not null check (char_length(trim(subject)) > 0),
  category text check (category is null or category in ('Bug', 'Account', 'Idea', 'Polish', 'Other')),
  message text not null check (char_length(trim(message)) > 0),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved', 'closed')),
  app_version text,
  platform text,
  contact_email text,
  screenshot_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists support_tickets_user_reference_idx
  on public.support_tickets (user_id, reference);

create index if not exists support_tickets_user_created_idx
  on public.support_tickets (user_id, created_at desc);

drop trigger if exists support_tickets_set_updated_at on public.support_tickets;
create trigger support_tickets_set_updated_at
  before update on public.support_tickets
  for each row execute function public.set_updated_at();

alter table public.support_tickets enable row level security;

drop policy if exists "support_tickets_select_own" on public.support_tickets;
create policy "support_tickets_select_own" on public.support_tickets
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "support_tickets_insert_own" on public.support_tickets;
create policy "support_tickets_insert_own" on public.support_tickets
  for insert
  to authenticated
  with check (auth.uid() = user_id);

comment on table public.support_tickets is
  'Feedback -> Email support ticket history (subject, category, message, optional screenshot in the private vault bucket at <uid>/support/, app version metadata) - v1.10.0.';
