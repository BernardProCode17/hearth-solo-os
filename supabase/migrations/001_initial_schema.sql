-- ============================================================
-- Hearth — Solo OS | 001_initial_schema.sql
--
-- 11 tables, every row owned by exactly one user and protected by RLS
-- (`auth.uid() = user_id` for select/insert/update/delete).
-- Mirrors src/types/contracts.ts and CONTRACTS.md — keep all three in sync.
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Shared helper: keep updated_at fresh on every UPDATE
-- ------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- 1. profiles — one row per auth user
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  full_name text,
  email text,
  phone text,
  address text,
  avatar_url text,
  emergency_contact_name text,
  emergency_contact_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 2. home_profile — one row per auth user
-- ============================================================
create table if not exists public.home_profile (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  home_type text not null default 'apartment'
    check (home_type in ('apartment', 'condo', 'house', 'townhouse', 'other')),
  laundry_setup text not null default 'none'
    check (laundry_setup in ('in_unit', 'in_building', 'shared_laundromat', 'none')),
  has_pets boolean not null default false,
  pets jsonb not null default '[]'::jsonb,
  quiet_hours_start time,
  quiet_hours_end time,
  default_energy text not null default 'medium'
    check (default_energy in ('low', 'medium', 'high')),
  currency text not null default 'CAD' check (currency in ('CAD')),
  week_starts_on text not null default 'sunday'
    check (week_starts_on in ('sunday', 'monday')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 3. tasks
-- ============================================================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  notes text,
  energy_level text not null default 'medium'
    check (energy_level in ('low', 'medium', 'high')),
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  due_date date,
  due_time time,
  completed boolean not null default false,
  completed_at timestamptz,
  category text,
  is_seeded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);
create index if not exists tasks_user_completed_idx on public.tasks (user_id, completed);

-- ============================================================
-- 4. task_logs — completion history; cascades with the parent task
-- ============================================================
create table if not exists public.task_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  completed_at timestamptz not null default now(),
  energy_level text
    check (energy_level in ('low', 'medium', 'high')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists task_logs_user_task_idx on public.task_logs (user_id, task_id);
create index if not exists task_logs_user_completed_idx
  on public.task_logs (user_id, completed_at desc);

-- ============================================================
-- 5. calendar_events — non-task events
-- ============================================================
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  notes text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_range_check check (ends_at is null or ends_at >= starts_at)
);

create index if not exists calendar_events_user_starts_idx
  on public.calendar_events (user_id, starts_at);

-- ============================================================
-- 6. budget_bills — recurring bills (CAD)
-- ============================================================
create table if not exists public.budget_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  due_day integer check (due_day between 1 and 31),
  category text,
  recurrence text not null default 'monthly'
    check (recurrence in ('one_time', 'weekly', 'monthly', 'yearly')),
  is_paid boolean not null default false,
  last_paid_at timestamptz,
  currency text not null default 'CAD' check (currency in ('CAD')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists budget_bills_user_due_idx on public.budget_bills (user_id, due_day);

-- ============================================================
-- 7. expenses — one-off spending (CAD); optionally linked to a bill
-- ============================================================
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  bill_id uuid references public.budget_bills (id) on delete set null,
  title text not null,
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  category text,
  spent_on date not null default current_date,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expenses_user_spent_idx on public.expenses (user_id, spent_on desc);
create index if not exists expenses_bill_idx on public.expenses (bill_id);

-- ============================================================
-- 8. notes — searchable reference notes
-- ============================================================
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notes_user_updated_idx on public.notes (user_id, updated_at desc);

-- ============================================================
-- 9. consumables — supplies / inventory
-- ============================================================
create table if not exists public.consumables (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  category text,
  quantity numeric(10, 2) not null default 0 check (quantity >= 0),
  unit text,
  restock_threshold numeric(10, 2) not null default 1 check (restock_threshold >= 0),
  last_restocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists consumables_user_qty_idx on public.consumables (user_id, quantity);

-- ============================================================
-- 10. documents — vault metadata (files live in Supabase Storage)
-- ============================================================
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  doc_type text not null default 'other'
    check (doc_type in ('id', 'lease', 'insurance', 'medical', 'pet', 'warranty', 'tax', 'other')),
  storage_path text not null,
  mime_type text,
  size_bytes bigint check (size_bytes >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists documents_user_type_idx on public.documents (user_id, doc_type);

-- ============================================================
-- 11. emergency_card — one row per auth user
-- ============================================================
create table if not exists public.emergency_card (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  blood_type text,
  allergies text,
  medical_conditions text,
  medications text,
  emergency_contacts jsonb not null default '[]'::jsonb,
  pet_care_notes text,
  entry_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- updated_at triggers (all 11 tables)
-- ============================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'profiles', 'home_profile', 'tasks', 'task_logs', 'calendar_events',
    'budget_bills', 'expenses', 'notes', 'consumables', 'documents', 'emergency_card'
  ];
begin
  foreach tbl in array tables loop
    execute format('drop trigger if exists %I on public.%I', 'set_' || tbl || '_updated_at', tbl);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      'set_' || tbl || '_updated_at', tbl
    );
  end loop;
end;
$$;

-- ============================================================
-- Auto-provision one profiles / home_profile / emergency_card row
-- for every new auth user (signup stays valid app state).
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.email
  )
  on conflict (user_id) do nothing;

  insert into public.home_profile (user_id) values (new.id)
  on conflict (user_id) do nothing;

  insert into public.emergency_card (user_id) values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Row Level Security: every table is scoped with auth.uid() = user_id
-- ============================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'profiles', 'home_profile', 'tasks', 'task_logs', 'calendar_events',
    'budget_bills', 'expenses', 'notes', 'consumables', 'documents', 'emergency_card'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I enable row level security', tbl);

    execute format('drop policy if exists %I on public.%I', tbl || '_select_own', tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated using (auth.uid() = user_id)',
      tbl || '_select_own', tbl
    );

    execute format('drop policy if exists %I on public.%I', tbl || '_insert_own', tbl);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (auth.uid() = user_id)',
      tbl || '_insert_own', tbl
    );

    execute format('drop policy if exists %I on public.%I', tbl || '_update_own', tbl);
    execute format(
      'create policy %I on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl || '_update_own', tbl
    );

    execute format('drop policy if exists %I on public.%I', tbl || '_delete_own', tbl);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (auth.uid() = user_id)',
      tbl || '_delete_own', tbl
    );
  end loop;
end;
$$;



