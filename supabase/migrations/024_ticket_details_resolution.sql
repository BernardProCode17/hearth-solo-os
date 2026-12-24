-- ============================================================
-- Hearth — Solo OS | 024_ticket_details_resolution.sql
--
-- v1.10.1 — Batch 4 polish (additive / idempotent):
-- - support_tickets.admin_reply / resolved_at / user_confirmed_at /
--   reopen_note: Keepwell support can reply and resolve a ticket; the ticket
--   owner can Confirm resolved (resolved -> closed) or Reopen
--   (resolved -> open, optional follow-up note) their own ticket.
-- - RLS: own-row UPDATE only (SELECT / INSERT policies from 023 unchanged,
--   still no DELETE). Column privileges restrict authenticated users to the
--   transition columns — admin_reply and the ticket content stay read-only.
-- - BEFORE UPDATE trigger enforces the allowed transitions for end-user
--   requests (auth.uid() = owner). service_role / SQL editor (auth.uid() is
--   null) keeps full admin writes, e.g. status = 'resolved' + admin_reply.
-- Applied with `npx supabase db push --remote --yes`.
-- ============================================================

alter table public.support_tickets
  add column if not exists admin_reply text,
  add column if not exists resolved_at timestamptz,
  add column if not exists user_confirmed_at timestamptz,
  add column if not exists reopen_note text;

comment on column public.support_tickets.admin_reply is
  'Keepwell support reply (written by service_role / dashboard only; read-only for the ticket owner) - v1.10.1.';
comment on column public.support_tickets.resolved_at is
  'When support marked the ticket resolved (cleared on Reopen) - drives the 7-day auto-close hint - v1.10.1.';
comment on column public.support_tickets.user_confirmed_at is
  'When the owner confirmed resolved (resolved -> closed) or the ticket auto-closed - v1.10.1.';
comment on column public.support_tickets.reopen_note is
  'Optional follow-up note added when the owner reopens a resolved ticket (max 500 chars) - v1.10.1.';

-- Own-row UPDATE policy (only the transition columns are granted below).
drop policy if exists "support_tickets_update_own" on public.support_tickets;
create policy "support_tickets_update_own" on public.support_tickets
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Strict column privileges: remove the default table-level UPDATE grant and
-- hand authenticated users only the transition columns.
revoke update on public.support_tickets from anon, authenticated;
grant update (status, resolved_at, user_confirmed_at, reopen_note)
  on public.support_tickets to authenticated;

-- Transition guard for end-user requests.
create or replace function public.support_tickets_guard_user_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Admin / service-role writes have no end-user auth.uid(): allow them.
  if auth.uid() is null or auth.uid() <> old.user_id then
    return new;
  end if;

  -- Ticket content and admin fields are never user-editable.
  if new.user_id is distinct from old.user_id
     or new.reference is distinct from old.reference
     or new.subject is distinct from old.subject
     or new.category is distinct from old.category
     or new.message is distinct from old.message
     or new.app_version is distinct from old.app_version
     or new.platform is distinct from old.platform
     or new.contact_email is distinct from old.contact_email
     or new.screenshot_path is distinct from old.screenshot_path
     or new.admin_reply is distinct from old.admin_reply
     or new.created_at is distinct from old.created_at then
    raise exception 'Only the ticket status and resolution fields can be updated.';
  end if;

  -- The follow-up note may only be added while reopening a resolved ticket.
  if new.reopen_note is distinct from old.reopen_note
     and not (old.status = 'resolved' and new.status = 'open') then
    raise exception 'A follow-up note can only be added when reopening a ticket.';
  end if;

  if new.status is distinct from old.status then
    if old.status = 'resolved' and new.status = 'closed' then
      -- Confirm resolved: keep resolved_at, stamp user_confirmed_at.
      new.resolved_at := old.resolved_at;
      new.user_confirmed_at := coalesce(new.user_confirmed_at, now());
    elsif old.status = 'resolved' and new.status = 'open' then
      -- Reopen: back to open, clear the resolution fields.
      new.resolved_at := null;
      new.user_confirmed_at := null;
    else
      raise exception 'A ticket can only be confirmed (resolved -> closed) or reopened (resolved -> open).';
    end if;
  else
    if new.resolved_at is distinct from old.resolved_at
       or new.user_confirmed_at is distinct from old.user_confirmed_at then
      raise exception 'Resolution fields can only change together with the ticket status.';
    end if;
  end if;

  if new.reopen_note is not null and char_length(new.reopen_note) > 500 then
    raise exception 'Keep the follow-up note to 500 characters or fewer.';
  end if;

  return new;
end;
$$;

drop trigger if exists support_tickets_guard_user_updates on public.support_tickets;
create trigger support_tickets_guard_user_updates
  before update on public.support_tickets
  for each row execute function public.support_tickets_guard_user_updates();
