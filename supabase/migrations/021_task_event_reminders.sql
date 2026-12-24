-- ============================================================
-- Hearth — Solo OS | 021_task_event_reminders.sql
--
-- v1.8.1 — Per-item date reminders (Batch 2 finish):
-- - tasks.reminders jsonb not null default '[]': per-task reminder specs
-- - calendar_events.reminders jsonb not null default '[]': per-event specs
-- Spec shape (validated in src/lib/itemReminderRules.ts):
--   [{ id, kind: "relative", amount: 15, unit: "minutes"|"hours"|"days"|"weeks" }
--    { id, kind: "absolute", at: "<ISO timestamp>" }]
-- Relative offsets count back from the item's due date + time (tasks: due_date
-- + due_time, else 9:00 AM local) or the event start (all-day events 9:00 AM
-- local). Device notifications are scheduled locally from these specs; no
-- server-side reminder state or additional RLS is needed (both tables already
-- carry own-row policies). Additive / idempotent only.
-- Applied with `npx supabase db push --remote --yes`.
-- ============================================================

alter table public.tasks
  add column if not exists reminders jsonb not null default '[]'::jsonb;

alter table public.calendar_events
  add column if not exists reminders jsonb not null default '[]'::jsonb;

comment on column public.tasks.reminders is
  'Per-item date reminders: [{ id, kind: relative|absolute, amount?, unit?, at? }] (v1.8.1).';

comment on column public.calendar_events.reminders is
  'Per-item date reminders: [{ id, kind: relative|absolute, amount?, unit?, at? }] (v1.8.1).';
