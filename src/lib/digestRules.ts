/**
 * Pure anti-nag daily digest rules: quiet-hours math, next allowed digest time,
 * and calm digest content that is skipped when nothing needs attention.
 * Zero runtime dependencies so it can be executed with Node.
 */

export const DEFAULT_DIGEST_HOUR = 9;
export const DEFAULT_DIGEST_MINUTE = 0;
export const DIGEST_BILL_WINDOW_DAYS = 3;

export interface DigestTaskLike {
  title: string;
  due_date: string | null;
  completed: boolean;
}

export interface DigestBillLike {
  name: string;
  due_day: number | null;
  is_paid: boolean;
}

export interface QuietHoursWindow {
  startMinutes: number;
  endMinutes: number;
  start: string;
  end: string;
}

export interface DailyDigestPlan {
  shouldNotify: boolean;
  title: string;
  body: string;
  /** Local date key (`YYYY-MM-DD`) of the planned delivery day. */
  dedupeKey: string;
  /** Local time the notification should fire (null when skipped). */
  nextDigestAt: Date | null;
  overdueTaskCount: number;
  dueTodayTaskCount: number;
  billsDueSoonCount: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatClockMinutes(totalMinutes: number): string {
  const bounded = ((totalMinutes % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(bounded / 60))}:${pad2(bounded % 60)}`;
}

/** Parse `HH:MM` / `HH:MM:SS` / `H:MM` into minutes since midnight. */
export function parseTimeToMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  const hoursPart = match?.[1];
  const minutesPart = match?.[2];
  if (!hoursPart || !minutesPart) return null;
  return Number(hoursPart) * 60 + Number(minutesPart);
}

/** Quiet window in minutes; null when unset or zero-length. Supports overnight wrap. */
export function getQuietHoursWindow(
  start: string | null | undefined,
  end: string | null | undefined,
): QuietHoursWindow | null {
  const startMinutes = parseTimeToMinutes(start);
  const endMinutes = parseTimeToMinutes(end);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) return null;
  return {
    startMinutes,
    endMinutes,
    start: formatClockMinutes(startMinutes),
    end: formatClockMinutes(endMinutes),
  };
}

export function isWithinQuietHours(date: Date, window: QuietHoursWindow | null): boolean {
  if (!window) return false;
  const minutes = date.getHours() * 60 + date.getMinutes();
  if (window.startMinutes < window.endMinutes) {
    return minutes >= window.startMinutes && minutes < window.endMinutes;
  }
  return minutes >= window.startMinutes || minutes < window.endMinutes;
}

function getQuietEndAfter(date: Date, window: QuietHoursWindow): Date {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const endHour = Math.floor(window.endMinutes / 60);
  const endMinute = window.endMinutes % 60;
  const minutes = date.getHours() * 60 + date.getMinutes();

  if (window.startMinutes < window.endMinutes) {
    return new Date(year, month, day, endHour, endMinute, 0, 0);
  }
  const dayOffset = minutes >= window.startMinutes ? 1 : 0;
  return new Date(year, month, day + dayOffset, endHour, endMinute, 0, 0);
}

/**
 * Next allowed delivery time: the next local `digestHour:digestMinute` that is
 * in the future and outside quiet hours (shifted to the quiet-window end when
 * it would land inside; rolled to the next day when already passed).
 */
export function getNextDigestTime(
  now: Date,
  quietStart: string | null | undefined = null,
  quietEnd: string | null | undefined = null,
  digestHour: number = DEFAULT_DIGEST_HOUR,
  digestMinute: number = DEFAULT_DIGEST_MINUTE,
): Date {
  const window = getQuietHoursWindow(quietStart, quietEnd);

  for (let offset = 0; offset < 14; offset += 1) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      digestHour,
      digestMinute,
      0,
      0,
    );
    if (candidate.getTime() <= now.getTime()) continue;
    if (!window || !isWithinQuietHours(candidate, window)) return candidate;
    const shifted = getQuietEndAfter(candidate, window);
    if (shifted.getTime() > now.getTime() && !isWithinQuietHours(shifted, window)) {
      return shifted;
    }
  }

  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    digestHour,
    digestMinute,
    0,
    0,
  );
}

function getMonthDayCount(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** Next occurrence date key for a bill `due_day` (today or later, clamped to month end). */
function getBillOccurrenceDateKey(dueDay: number, today: Date): string | null {
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return null;
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const current = new Date(today.getFullYear(), today.getMonth(), 1);
  for (let step = 0; step < 3; step += 1) {
    const year = current.getFullYear();
    const monthIndex = current.getMonth();
    const day = Math.min(dueDay, getMonthDayCount(year, monthIndex));
    const occurrence = new Date(year, monthIndex, day);
    if (occurrence.getTime() >= todayStart) {
      return toLocalDateKey(occurrence);
    }
    current.setMonth(monthIndex + 1, 1);
  }
  return null;
}

function isKeyWithinWindow(targetKey: string, today: Date, maxDays: number): boolean {
  for (let offset = 0; offset <= maxDays; offset += 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    if (toLocalDateKey(day) === targetKey) return true;
  }
  return false;
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Build the daily digest plan. Anti-nag guarantees:
 * - Nothing to report → `shouldNotify: false` (no notification scheduled).
 * - Only incomplete tasks due today/overdue and unpaid bills due within 3 days count.
 * - Copy is calm and non-judgmental (no streaks/exclamations).
 * - Delivery time is moved out of quiet hours.
 */
export function buildDailyDigestPlan(input: {
  tasks: DigestTaskLike[];
  bills: DigestBillLike[];
  now?: Date;
  quietStart?: string | null;
  quietEnd?: string | null;
  digestHour?: number;
  digestMinute?: number;
}): DailyDigestPlan {
  const now = input.now ?? new Date();
  const todayKey = toLocalDateKey(now);

  let overdueTaskCount = 0;
  let dueTodayTaskCount = 0;
  for (const task of input.tasks) {
    if (task.completed || !task.due_date) continue;
    if (task.due_date < todayKey) overdueTaskCount += 1;
    else if (task.due_date === todayKey) dueTodayTaskCount += 1;
  }

  let billsDueSoonCount = 0;
  for (const bill of input.bills) {
    if (bill.is_paid || bill.due_day == null) continue;
    const occurrenceKey = getBillOccurrenceDateKey(bill.due_day, now);
    if (occurrenceKey && isKeyWithinWindow(occurrenceKey, now, DIGEST_BILL_WINDOW_DAYS)) {
      billsDueSoonCount += 1;
    }
  }

  const actionable = overdueTaskCount + dueTodayTaskCount + billsDueSoonCount;
  if (actionable === 0) {
    return {
      shouldNotify: false,
      title: "",
      body: "",
      dedupeKey: todayKey,
      nextDigestAt: null,
      overdueTaskCount,
      dueTodayTaskCount,
      billsDueSoonCount,
    };
  }

  const nextDigestAt = getNextDigestTime(
    now,
    input.quietStart ?? null,
    input.quietEnd ?? null,
    input.digestHour ?? DEFAULT_DIGEST_HOUR,
    input.digestMinute ?? DEFAULT_DIGEST_MINUTE,
  );

  const parts: string[] = [];
  if (overdueTaskCount > 0) parts.push(pluralize(overdueTaskCount, "overdue task", "overdue tasks"));
  if (dueTodayTaskCount > 0) parts.push(`${pluralize(dueTodayTaskCount, "task", "tasks")} due today`);
  if (billsDueSoonCount > 0) parts.push(pluralize(billsDueSoonCount, "bill due soon", "bills due soon"));

  return {
    shouldNotify: true,
    title: "Today in Keepwell OS",
    body: `${parts.join(" · ")}. Open Keepwell OS when you have a moment.`,
    dedupeKey: toLocalDateKey(nextDigestAt),
    nextDigestAt,
    overdueTaskCount,
    dueTodayTaskCount,
    billsDueSoonCount,
  };
}

function formatHourMinute(date: Date): string {
  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${pad2(minutes)} ${suffix}`;
}

/** Friendly schedule label: “Today at 9:00 AM” / “Tomorrow at 9:00 AM” / “Dec 20 at 9:00 AM”. */
export function formatDigestScheduleLabel(date: Date, now: Date = new Date()): string {
  const todayKey = toLocalDateKey(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const dateKey = toLocalDateKey(date);
  const time = formatHourMinute(date);
  if (dateKey === todayKey) return `Today at ${time}`;
  if (dateKey === toLocalDateKey(tomorrow)) return `Tomorrow at ${time}`;
  const month = date.toLocaleString("en-US", { month: "short" });
  return `${month} ${date.getDate()} at ${time}`;
}
