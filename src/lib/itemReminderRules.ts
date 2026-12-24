import type {
  IsoDate,
  IsoTime,
  IsoTimestamp,
  ItemReminder,
  RelativeItemReminder,
  AbsoluteItemReminder,
  ReminderOffsetUnit,
} from "@/types/contracts";

/**
 * Pure per-item date reminder rules (v1.8.1, migration 021): presets, custom
 * offsets (any number + unit), exact date/time reminders, stored-jsonb
 * sanitising, trigger math, validation, labels, and a deterministic schedule
 * plan + diff. Zero runtime side effects (type-only imports) so the logic can
 * be executed directly with Node.
 *
 * A reminder stored on a Task / Calendar event is either
 * - `{ kind: "relative", amount, unit }` — fires `amount` `unit`s BEFORE the
 *   item's due date + time (tasks) or start (events), or
 * - `{ kind: "absolute", at }` — fires at that exact ISO instant.
 */

export const REMINDER_ALL_DAY_HOUR = 9;
export const MAX_ITEM_REMINDERS = 5;
export const MAX_SCHEDULED_REMINDERS = 60;

export interface ReminderPreset {
  id: string;
  amount: number;
  unit: ReminderOffsetUnit;
  label: string;
}

/** Quick presets shown as chips (custom offsets + exact date/time are always available). */
export const ITEM_REMINDER_PRESETS: ReminderPreset[] = [
  { id: "15m", amount: 15, unit: "minutes", label: "15 min before" },
  { id: "30m", amount: 30, unit: "minutes", label: "30 min before" },
  { id: "1h", amount: 1, unit: "hours", label: "1 hour before" },
  { id: "2h", amount: 2, unit: "hours", label: "2 hours before" },
  { id: "1d", amount: 1, unit: "days", label: "1 day before" },
  { id: "3d", amount: 3, unit: "days", label: "3 days before" },
  { id: "1w", amount: 1, unit: "weeks", label: "1 week before" },
  { id: "2w", amount: 2, unit: "weeks", label: "2 weeks before" },
];

export const REMINDER_UNIT_OPTIONS: { value: ReminderOffsetUnit; label: string }[] = [
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
  { value: "weeks", label: "Weeks" },
];

const UNIT_MINUTES: Record<ReminderOffsetUnit, number> = {
  minutes: 1,
  hours: 60,
  days: 60 * 24,
  weeks: 60 * 24 * 7,
};

/** Offsets longer than a year are rejected (keeps notification triggers sane). */
const MAX_OFFSET_MINUTES = UNIT_MINUTES.weeks * 52;

export function isReminderUnit(value: unknown): value is ReminderOffsetUnit {
  return value === "minutes" || value === "hours" || value === "days" || value === "weeks";
}

export function getReminderUnitMinutes(unit: ReminderOffsetUnit): number {
  return UNIT_MINUTES[unit] ?? 1;
}

let reminderSequence = 0;

/** Unique-enough id for a new reminder spec (stored in the jsonb array). */
export function createReminderId(): string {
  reminderSequence += 1;
  return `r${Date.now().toString(36)}${reminderSequence.toString(36)}`;
}

export function isItemReminder(value: unknown): value is ItemReminder {
  if (!value || typeof value !== "object") return false;
  const raw = value as Partial<ItemReminder> & Record<string, unknown>;
  if (typeof raw.id !== "string" || raw.id.trim().length === 0) return false;
  if (raw.kind === "relative") {
    return (
      typeof raw.amount === "number" &&
      Number.isFinite(raw.amount) &&
      raw.amount > 0 &&
      isReminderUnit(raw.unit)
    );
  }
  if (raw.kind === "absolute") {
    return typeof raw.at === "string" && !Number.isNaN(new Date(raw.at).getTime());
  }
  return false;
}

/**
 * Sanitize a stored / unknown reminders value: keeps valid specs, drops junk,
 * de-duplicates ids, caps at MAX_ITEM_REMINDERS. Never throws.
 */
export function sanitizeItemReminders(raw: unknown): ItemReminder[] {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set<string>();
  const out: ItemReminder[] = [];
  for (const entry of list) {
    if (out.length >= MAX_ITEM_REMINDERS) break;
    if (!isItemReminder(entry)) continue;
    const id = entry.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);
    if (entry.kind === "relative") {
      out.push({ id, kind: "relative", amount: Math.round(entry.amount), unit: entry.unit });
    } else {
      out.push({ id, kind: "absolute", at: entry.at });
    }
  }
  return out;
}

export function createRelativeReminder(
  amount: number,
  unit: ReminderOffsetUnit,
  id: string = createReminderId(),
): RelativeItemReminder {
  return { id, kind: "relative", amount, unit };
}

export function createAbsoluteReminder(
  at: IsoTimestamp | Date,
  id: string = createReminderId(),
): AbsoluteItemReminder {
  return { id, kind: "absolute", at: at instanceof Date ? at.toISOString() : at };
}

/** "15 minutes" / "1 hour" / "3 days" / "2 weeks" (pluralised). */
export function formatReminderOffset(amount: number, unit: ReminderOffsetUnit): string {
  const rounded = Math.max(1, Math.round(amount));
  const singular = unit.slice(0, -1);
  return `${rounded} ${rounded === 1 ? singular : unit}`;
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** "Dec 26 at 9:00 AM" for a local Date. */
export function formatReminderWhen(date: Date): string {
  const month = MONTHS_SHORT[date.getMonth()] ?? "";
  const hours = date.getHours();
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${month} ${date.getDate()} at ${hour12}:${minutes} ${suffix}`;
}

/** "15 minutes before" / "Dec 26 at 9:00 AM" for a reminder spec. */
export function formatItemReminderLabel(reminder: ItemReminder): string {
  if (reminder.kind === "relative") {
    return `${formatReminderOffset(reminder.amount, reminder.unit)} before`;
  }
  const when = new Date(reminder.at);
  if (Number.isNaN(when.getTime())) return "Reminder";
  return formatReminderWhen(when);
}

/**
 * Local Date for an ISO date + optional 24-hour time; all-day / untimed items
 * use REMINDER_ALL_DAY_HOUR (09:00) on the date. Null when the date is malformed.
 */
export function buildReminderBaseAt(input: {
  date: IsoDate | null | undefined;
  time?: IsoTime | null;
  allDay?: boolean;
}): Date | null {
  const dateIso = (input.date ?? "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;

  if (input.allDay) {
    return new Date(year, month - 1, day, REMINDER_ALL_DAY_HOUR, 0, 0, 0);
  }

  let hours = REMINDER_ALL_DAY_HOUR;
  let minutes = 0;
  const timeText = (input.time ?? "").trim();
  if (timeText.length > 0) {
    const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(timeText);
    if (!timeMatch) return null;
    const parsedHours = Number(timeMatch[1]);
    const parsedMinutes = Number(timeMatch[2]);
    if (
      !Number.isFinite(parsedHours) ||
      !Number.isFinite(parsedMinutes) ||
      parsedHours < 0 ||
      parsedHours > 23 ||
      parsedMinutes < 0 ||
      parsedMinutes > 59
    ) {
      return null;
    }
    hours = parsedHours;
    minutes = parsedMinutes;
  }
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

/** Base time for a task: due date + due time (else 9:00 AM local); null without a due date. */
export function getTaskReminderBase(task: {
  due_date: IsoDate | null;
  due_time?: IsoTime | null;
}): Date | null {
  return buildReminderBaseAt({ date: task.due_date, time: task.due_time ?? null });
}

/** Base time for an event: its start instant (all-day events: 9:00 AM local on that date). */
export function getEventReminderBase(event: {
  starts_at: IsoTimestamp;
  all_day?: boolean;
}): Date | null {
  const start = new Date(event.starts_at);
  if (Number.isNaN(start.getTime())) return null;
  if (!event.all_day) return start;
  return new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    REMINDER_ALL_DAY_HOUR,
    0,
    0,
    0,
  );
}

/** Exact Date a reminder fires at (null when the spec/base is malformed). */
export function computeItemReminderTrigger(
  baseAt: Date | null,
  reminder: ItemReminder,
): Date | null {
  if (reminder.kind === "absolute") {
    const at = new Date(reminder.at);
    return Number.isNaN(at.getTime()) ? null : at;
  }
  if (!baseAt) return null;
  if (!Number.isFinite(reminder.amount) || reminder.amount <= 0 || !isReminderUnit(reminder.unit)) {
    return null;
  }
  const offsetMinutes = reminder.amount * UNIT_MINUTES[reminder.unit];
  return new Date(baseAt.getTime() - offsetMinutes * 60 * 1000);
}

/**
 * Validate an item's reminder specs before saving. Returns an error message
 * (first problem) or null. Past trigger times are NOT an error here — they are
 * simply skipped when scheduling; the picker blocks adding past reminders.
 */
export function validateItemReminders(reminders: ItemReminder[], baseAt: Date | null): string | null {
  if (reminders.length > MAX_ITEM_REMINDERS) {
    return `Keep up to ${MAX_ITEM_REMINDERS} reminders per item.`;
  }
  for (const reminder of reminders) {
    if (!isItemReminder(reminder)) {
      return "One of these reminders is incomplete — remove it and add it again.";
    }
    if (reminder.kind === "relative") {
      if (!Number.isInteger(reminder.amount) || reminder.amount <= 0) {
        return "Reminder offset must be a whole number above 0.";
      }
      const totalMinutes = reminder.amount * getReminderUnitMinutes(reminder.unit);
      if (totalMinutes > MAX_OFFSET_MINUTES) {
        return "Reminder offsets can be at most 52 weeks before the due date.";
      }
      if (!baseAt) {
        return "Add a due date (or date and time) to use reminders before the due date.";
      }
    } else if (Number.isNaN(new Date(reminder.at).getTime())) {
      return "Pick a valid date and time for this reminder.";
    }
  }
  return null;
}

export type ItemReminderOwnerKind = "task" | "event";

export interface ReminderPlanTaskSource {
  id: string;
  title: string;
  due_date: IsoDate | null;
  due_time?: IsoTime | null;
  completed: boolean;
  reminders?: unknown;
}

export interface ReminderPlanEventSource {
  id: string;
  title: string;
  starts_at: IsoTimestamp;
  all_day?: boolean;
  reminders?: unknown;
}

export interface ItemReminderPlanEntry {
  /** Stable notification key: `task:<id>:<reminderId>` / `event:<id>:<reminderId>`. */
  key: string;
  ownerKind: ItemReminderOwnerKind;
  ownerId: string;
  reminderId: string;
  triggerAt: Date;
  /** Change-detection signature (`key|triggerIso`). */
  signature: string;
  title: string;
  body: string;
  reminderLabel: string;
}

export function buildItemReminderSignature(key: string, triggerAt: Date): string {
  return `${key}|${triggerAt.toISOString()}`;
}

/**
 * Deterministic device reminder plan across every task + calendar event:
 * - relative offsets count back from the task's due date/time or the event start
 * - completed tasks are skipped (their reminders are cancelled)
 * - past triggers are skipped
 * - sorted by trigger time and capped at MAX_SCHEDULED_REMINDERS
 */
export function buildItemReminderPlan(
  input: { tasks: ReminderPlanTaskSource[]; events: ReminderPlanEventSource[] },
  now: Date = new Date(),
  options: { max?: number } = {},
): ItemReminderPlanEntry[] {
  const max = options.max ?? MAX_SCHEDULED_REMINDERS;
  const nowMs = now.getTime();
  const plan: ItemReminderPlanEntry[] = [];

  const pushEntry = (
    ownerKind: ItemReminderOwnerKind,
    ownerId: string,
    title: string,
    baseAt: Date | null,
    body: string,
    reminder: ItemReminder,
  ) => {
    const triggerAt = computeItemReminderTrigger(baseAt, reminder);
    if (!triggerAt || triggerAt.getTime() <= nowMs) return;
    const key = `${ownerKind}:${ownerId}:${reminder.id}`;
    plan.push({
      key,
      ownerKind,
      ownerId,
      reminderId: reminder.id,
      triggerAt,
      signature: buildItemReminderSignature(key, triggerAt),
      title,
      body,
      reminderLabel: formatItemReminderLabel(reminder),
    });
  };

  for (const task of input.tasks) {
    if (task.completed) continue;
    const reminders = sanitizeItemReminders(task.reminders);
    if (reminders.length === 0) continue;
    const baseAt = getTaskReminderBase(task);
    const body = `Task · due ${baseAt ? formatReminderWhen(baseAt) : "any time"}`;
    for (const reminder of reminders) {
      pushEntry("task", task.id, task.title, baseAt, body, reminder);
    }
  }

  for (const event of input.events) {
    const reminders = sanitizeItemReminders(event.reminders);
    if (reminders.length === 0) continue;
    const baseAt = getEventReminderBase(event);
    const body = `Event · starts ${baseAt ? formatReminderWhen(baseAt) : "soon"}`;
    for (const reminder of reminders) {
      pushEntry("event", event.id, event.title, baseAt, body, reminder);
    }
  }

  plan.sort((a, b) => a.triggerAt.getTime() - b.triggerAt.getTime() || a.key.localeCompare(b.key));
  return plan.slice(0, Math.max(0, max));
}

/** Minimal shape of a scheduled-notification record in the AsyncStorage map. */
export interface ReminderScheduleRecordLike {
  notificationId: string;
  signature: string;
}

/**
 * Diff a fresh plan against the already-scheduled map:
 * - `cancel`: records that are gone or whose signature changed (must be cancelled)
 * - `keep`: records that still match (re-used as-is)
 * - `schedule`: plan entries that still need a notification
 */
export function diffReminderPlan<T extends ReminderScheduleRecordLike>(
  plan: ItemReminderPlanEntry[],
  map: Record<string, T>,
): { cancel: T[]; keep: Record<string, T>; schedule: ItemReminderPlanEntry[] } {
  const planned = new Map(plan.map((entry) => [entry.key, entry]));
  const cancel: T[] = [];
  const keep: Record<string, T> = {};
  for (const [key, record] of Object.entries(map)) {
    const entry = planned.get(key);
    if (entry && entry.signature === record.signature) {
      keep[key] = record;
    } else {
      cancel.push(record);
    }
  }
  const schedule = plan.filter((entry) => !keep[entry.key]);
  return { cancel, keep, schedule };
}

/** Number of valid reminders stored on an item (for row badges). */
export function countItemReminders(raw: unknown): number {
  return sanitizeItemReminders(raw).length;
}
