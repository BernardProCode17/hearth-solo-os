-- ============================================================
-- Keepwell OS (formerly Hearth — Solo OS) | 027_access_tags.sql
--
-- v1.12.0 — server-managed access tags on profiles (additive / idempotent):
-- - profiles.access_tags text[] not null default '{}' — allowed values:
--   'admin' | 'promoter' | 'tester' (CHECK profiles_access_tags_check).
--   Server-managed: the guard trigger blocks end-user changes (regular users
--   can never write access_tags or is_admin).
-- - profiles.is_admin stays in place as a derived mirror of the 'admin' tag
--   (recomputed by the guard trigger on every trusted write), so
--   public.is_admin() and the Support Inbox keep working unchanged.
-- - Existing admins (is_admin = true) are backfilled with 'admin'.
-- - The owner account (bernardanthonyclarke1292@gmail.com) is seeded with
--   'admin' — also the future unrestricted paid-feature bypass once
--   monetization ships (nothing in the client enforces paywalls yet).
-- - public.has_access_tag(tag text) helper (security definer) for future RLS /
--   entitlement checks.
-- - No RLS policy changes: profiles policies stay own-row.
-- Applied with `npx supabase db push --remote --yes`.
-- ============================================================

-- ---------- 1) profiles.access_tags (server-managed) ----------
alter table public.profiles
  add column if not exists access_tags text[] not null default '{}'::text[];

comment on column public.profiles.access_tags is
  'Server-managed access tags (v1.12.0): admin | promoter | tester. Never editable by end users; only service_role / SQL editor can change it. The admin tag is mirrored into profiles.is_admin.';

alter table public.profiles
  drop constraint if exists profiles_access_tags_check;
alter table public.profiles
  add constraint profiles_access_tags_check
  check (access_tags <@ array['admin', 'promoter', 'tester']::text[]);

-- ---------- 2) Backfill existing admins with the admin tag ----------
update public.profiles
   set access_tags = array_append(access_tags, 'admin')
 where is_admin = true
   and not ('admin' = any(access_tags));

-- ---------- 3) Guard trigger: access_tags + is_admin are server-managed ----------
create or replace function public.profiles_guard_is_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- service_role / SQL editor (no end-user JWT) may set the server-managed
  -- fields. access_tags is the source of truth; is_admin mirrors the
  -- 'admin' tag so public.is_admin() and the Support Inbox keep working.
  if auth.uid() is null then
    if tg_op = 'INSERT' then
      new.access_tags := coalesce(new.access_tags, '{}'::text[]);
    else
      new.access_tags := coalesce(new.access_tags, old.access_tags, '{}'::text[]);
    end if;
    new.is_admin := 'admin' = any(new.access_tags);
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_admin := false;
    new.access_tags := '{}'::text[];
    return new;
  end if;

  if new.is_admin is distinct from old.is_admin then
    raise exception 'is_admin is managed by the server.';
  end if;

  if new.access_tags is distinct from old.access_tags then
    raise exception 'access_tags is managed by the server.';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_is_admin on public.profiles;
create trigger profiles_guard_is_admin
  before insert or update on public.profiles
  for each row execute function public.profiles_guard_is_admin();

-- ---------- 4) Seed the owner account with the admin tag ----------
update public.profiles p
   set access_tags = (
         select array_agg(distinct tag order by tag)
           from unnest(p.access_tags || array['admin']) as tag
       )
 where p.user_id in (
   select u.id from auth.users u
    where lower(u.email) = lower('bernardanthonyclarke1292@gmail.com')
 )
   and not ('admin' = any(p.access_tags));

-- ---------- 5) is_admin() also honors the admin tag ----------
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
       and (p.is_admin = true or 'admin' = any(coalesce(p.access_tags, '{}'::text[])))
  );
$$;

-- ---------- 6) Entitlement helper for the future paid-feature bypass ----------
create or replace function public.has_access_tag(tag text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
     where p.user_id = auth.uid()
       and tag = any(coalesce(p.access_tags, '{}'::text[]))
  );
$$;

comment on function public.has_access_tag(text) is
  'True when the signed-in user holds the given access tag (admin | promoter | tester). v1.12.0 - reserved for the future paid-feature bypass; nothing enforces paywalls yet.';