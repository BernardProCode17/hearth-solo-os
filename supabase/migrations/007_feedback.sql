-- ============================================================
-- Hearth — Solo OS | 007_feedback.sql
--
-- In-app Feedback card submissions (one row per sent message).
-- RLS: authenticated users can INSERT and SELECT only their own rows —
-- there are no public/anon policies, no other-user reads, and no update or
-- delete policies. Additive table only — the 11 core tables are unchanged.
--
-- Run this migration manually in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text check (category is null or category in ('Bug', 'Idea', 'Polish', 'Other')),
  message text not null check (char_length(trim(message)) > 0),
  app_version text,
  created_at timestamptz not null default now()
);

create index if not exists feedback_user_created_idx
  on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "feedback_insert_own" on public.feedback;
create policy "feedback_insert_own" on public.feedback
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "feedback_select_own" on public.feedback;
create policy "feedback_select_own" on public.feedback
  for select
  to authenticated
  using (auth.uid() = user_id);
