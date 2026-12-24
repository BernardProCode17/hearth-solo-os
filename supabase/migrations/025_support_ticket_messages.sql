-- ============================================================
-- Hearth — Solo OS | 025_support_ticket_messages.sql
--
-- v1.10.2 — in-app threaded support conversation + admin Support Inbox
-- (additive / idempotent):
-- - profiles.is_admin boolean not null default false — server-managed
--   (guard trigger blocks end-user changes); the owner/admin account is
--   promoted below by exact auth.users email match.
-- - public.is_admin() helper (security definer; checks profiles.user_id).
-- - support_ticket_messages: threaded replies per ticket (user / admin).
-- - RLS: owner or admin SELECT; owner INSERT only sender_role = 'user' on
--   their own non-closed ticket; admin INSERT sender_role = 'admin' on any
--   ticket. No UPDATE / DELETE policies (messages are immutable).
-- - support_tickets: admin SELECT-all + admin UPDATE policies; grant update
--   (admin_reply) to authenticated; the 024 guard trigger is re-created with
--   the admin bypass (owner Confirm resolved / Reopen rules unchanged).
-- - AFTER INSERT trigger bumps the ticket's updated_at and mirrors admin
--   replies into support_tickets.admin_reply (backward compatibility).
-- - Backfill: existing non-empty support_tickets.admin_reply rows become
--   sender_role = 'admin' messages (the initial ticket message stays in
--   support_tickets.message and renders as the first thread item).
-- Applied with `npx supabase db push --remote --yes`.
-- ============================================================

-- ---------- 1) profiles.is_admin (server-managed) ----------
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

comment on column public.profiles.is_admin is
  'Server-managed admin flag (v1.10.2) — unlocks the in-app Support Inbox. Never editable by end users; only service_role / SQL editor can change it.';

create or replace function public.profiles_guard_is_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- service_role / SQL editor (no end-user JWT) may set the flag.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_admin := false;
    return new;
  end if;

  if new.is_admin is distinct from old.is_admin then
    raise exception 'is_admin is managed by the server.';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_is_admin on public.profiles;
create trigger profiles_guard_is_admin
  before insert or update on public.profiles
  for each row execute function public.profiles_guard_is_admin();

-- Promote ONLY the owner/admin account (idempotent; affects 0 rows if the
-- account does not exist yet — re-run the statement later to promote it).
update public.profiles p
   set is_admin = true
 where p.user_id in (
   select u.id from auth.users u
    where lower(u.email) = lower('bernardanthonyclarke1292@gmail.com')
 );

update public.profiles p
   set is_admin = false
 where p.is_admin = true
   and p.user_id not in (
     select u.id from auth.users u
      where lower(u.email) = lower('bernardanthonyclarke1292@gmail.com')
   );

-- ---------- 2) admin helper ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
     where p.user_id = auth.uid()
       and p.is_admin = true
  );
$$;

-- ---------- 3) support_ticket_messages ----------
create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  sender_role text not null check (sender_role in ('user', 'admin')),
  body text not null check (char_length(trim(body)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists support_ticket_messages_ticket_created_idx
  on public.support_ticket_messages (ticket_id, created_at);

alter table public.support_ticket_messages enable row level security;

drop policy if exists "support_ticket_messages_select_accessible" on public.support_ticket_messages;
create policy "support_ticket_messages_select_accessible" on public.support_ticket_messages
  for select
  to authenticated
  using (
    exists (
      select 1 from public.support_tickets t
       where t.id = ticket_id
         and t.user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "support_ticket_messages_insert_owner" on public.support_ticket_messages;
create policy "support_ticket_messages_insert_owner" on public.support_ticket_messages
  for insert
  to authenticated
  with check (
    sender_role = 'user'
    and sender_id = auth.uid()
    and exists (
      select 1 from public.support_tickets t
       where t.id = ticket_id
         and t.user_id = auth.uid()
         and t.status <> 'closed'
    )
  );

drop policy if exists "support_ticket_messages_insert_admin" on public.support_ticket_messages;
create policy "support_ticket_messages_insert_admin" on public.support_ticket_messages
  for insert
  to authenticated
  with check (
    sender_role = 'admin'
    and sender_id = auth.uid()
    and public.is_admin()
  );

comment on table public.support_ticket_messages is
  'Threaded replies on a support ticket (sender_role user | admin). RLS: owner or admin read; owner writes user messages on their own non-closed ticket; admin writes admin messages - v1.10.2.';

-- ---------- 4) support_tickets: admin SELECT-all + admin UPDATE ----------
drop policy if exists "support_tickets_select_admin" on public.support_tickets;
create policy "support_tickets_select_admin" on public.support_tickets
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "support_tickets_update_admin" on public.support_tickets;
create policy "support_tickets_update_admin" on public.support_tickets
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Admins may also write admin_reply through the API (regular users are still
-- blocked by RLS + the transition guard trigger below).
grant update (admin_reply) on public.support_tickets to authenticated;

-- ---------- 5) 024 guard trigger + admin bypass ----------
create or replace function public.support_tickets_guard_user_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Admin / service-role writes (or no end-user JWT): allow them.
  if auth.uid() is null or auth.uid() <> old.user_id or public.is_admin() then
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
      new.resolved_at := old.resolved_at;
      new.user_confirmed_at := coalesce(new.user_confirmed_at, now());
    elsif old.status = 'resolved' and new.status = 'open' then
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

-- ---------- 6) message insert -> bump ticket + mirror admin_reply ----------
create or replace function public.support_ticket_messages_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Backfill / SQL-editor inserts (no end-user JWT) do not bump last activity.
  if auth.uid() is null then
    return null;
  end if;

  update public.support_tickets
     set updated_at = now(),
         admin_reply = case
           when NEW.sender_role = 'admin' then NEW.body
           else admin_reply
         end
   where id = NEW.ticket_id;
  return null;
end;
$$;

drop trigger if exists support_ticket_messages_after_insert on public.support_ticket_messages;
create trigger support_ticket_messages_after_insert
  after insert on public.support_ticket_messages
  for each row execute function public.support_ticket_messages_after_insert();

-- ---------- 7) Backfill existing admin_reply rows into the thread ----------
insert into public.support_ticket_messages (ticket_id, sender_id, sender_role, body, created_at)
select t.id,
       null,
       'admin',
       trim(t.admin_reply),
       coalesce(t.resolved_at, t.updated_at, t.created_at)
  from public.support_tickets t
 where t.admin_reply is not null
   and char_length(trim(t.admin_reply)) > 0
   and not exists (
     select 1 from public.support_ticket_messages m
      where m.ticket_id = t.id
        and m.sender_role = 'admin'
        and m.body = trim(t.admin_reply)
   );

