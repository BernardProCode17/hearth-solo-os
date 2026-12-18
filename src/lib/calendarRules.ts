import type {
  BillRecurrence,
  EnergyLevel,
  IsoDate,
  IsoTime,
  IsoTimestamp,
  WeekStart,
} from "@/types/contracts";

/**
 * Pure calendar rules for Plan — Calendar View (#8): unified items from
 * tasks, calendar_events, and budget_bills, month grid building, and agenda
 * ordering. Zero runtime dependencies so it can be executed directly with Node.
 */

export type CalendarItemType = "task" | "event" | "bill";

export interface CalendarTaskSource {
  id: string;
  title: string;
  due_date: IsoDate | null;
  due_time: IsoTime | null;
  energy_level: EnergyLevel;
  completed: boolean;
}

export interface CalendarEventSource {
  id: string;
  title: string;
  starts_at: IsoTimestamp;
  ends_at: IsoTimestamp | null;
  all_day: boolean;
  location: string | null;
}

export interface CalendarBillSource {
  id: string;
  name: string;
  amount: number;
  due_day: number | null;
  recurrence: BillRecurrence;
  is_paid: boolean;
}

export interface CalendarSources {
  tasks: CalendarTaskSource[];
  events: CalendarEventSource[];
  bills: CalendarBillSource[];
}

export interface CalendarTaskItem {
  type: "task";
  /** Unique key inside the visible range (task id). */
  id: string;
  sourceId: string;
  date: IsoDate;
  title: string;
  dueTime: IsoTime | null;
  timeLabel: string | null;
  energy_level: EnergyLevel;
  completed: boolean;
}

export interface CalendarEventItem {
  type: "event";
  id: string;
  sourceId: string;
  date: IsoDate;
  title: string;
  timeLabel: string | null;
  all_day: boolean;
  location: string | null;
  startsAt: IsoTimestamp;
  endsAt: IsoTimestamp | null;
}

export interface CalendarBillItem {
  type: "bill";
  /** `${sourceId}:${date}` — the same bill can appear once per visible month. */
  id: string;
  sourceId: string;
  date: IsoDate;
  title: string;
  amount: number;
  is_paid: boolean;
  recurrence: BillRecurrence;
}

export type CalendarItem = CalendarTaskItem | CalendarEventItem | CalendarBillItem;

export interface CalendarDayCell {
  date: IsoDate;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  items: CalendarItem[];
  dots: CalendarItemType[];
  totalCount: number;
}

export interface CalendarMonthModel {
  monthKey: string;
  year: number;
  month: number;
  title: string;
  weekdayLabels: string[];
  weeks: CalendarDayCell[][];
}

export interface BuildMonthCalendarInput {
  monthKey: string;
  weekStartsOn: WeekStart;
  todayIso: IsoDate;
  sources: CalendarSources;
}

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const DOT_TYPE_ORDER: CalendarItemType[] = ["task", "event", "bill"];

interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

interface MonthParts {
  year: number;
  month: number;
}

function parseIsoDateParts(iso: IsoDate): IsoDateParts {
  const [yearPart, monthPart, dayPart] = iso.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return { year, month, day };
}

function parseMonthKey(monthKey: string): MonthParts {
  const [yearPart, monthPart] = monthKey.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    throw new Error(`Invalid month key: ${monthKey}`);
  }
  return { year, month };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Format a Date using its local calendar day as `YYYY-MM-DD`. */
export function toLocalIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function addDaysIso(dateIso: IsoDate, days: number): IsoDate {
  const { year, month, day } = parseIsoDateParts(dateIso);
  return toLocalIsoDate(new Date(year, month - 1, day + days));
}

export function getMonthKeyFromIso(dateIso: IsoDate): string {
  return dateIso.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const totalMonths = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonthIndex = ((totalMonths % 12) + 12) % 12;
  return `${nextYear}-${pad2(nextMonthIndex + 1)}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatMonthTitle(year: number, month: number): string {
  return `${MONTHS_LONG[month - 1] ?? ""} ${year}`;
}

export function getWeekdayLabels(weekStartsOn: WeekStart): string[] {
  if (weekStartsOn === "monday") {
    return [...WEEKDAYS_SHORT.slice(1), WEEKDAYS_SHORT[0] ?? "Sun"];
  }
  return [...WEEKDAYS_SHORT];
}

function formatTwelveHour(hours: number, minutes: number): string {
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${pad2(minutes)} ${suffix}`;
}

/** Format a Postgres time (`HH:MM` / `HH:MM:SS`) as a 12-hour label. */
export function formatTimeLabel(time: IsoTime | null): string | null {
  if (!time) return null;
  const [hoursPart, minutesPart] = time.split(":");
  const hours = Number(hoursPart);
  const minutes = Number(minutesPart);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return formatTwelveHour(hours, minutes);
}

function formatLocalTimeFromTimestamp(timestamp: IsoTimestamp): string | null {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return formatTwelveHour(parsed.getHours(), parsed.getMinutes());
}

/** Local calendar date of a `timestamptz` timestamp, or null when invalid. */
export function getLocalDateFromTimestamp(timestamp: IsoTimestamp): IsoDate | null {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalIsoDate(parsed);
}

function isWithinRange(date: IsoDate, startDate: IsoDate, endDate: IsoDate): boolean {
  return date >= startDate && date <= endDate;
}

/**
 * Collect unified calendar items for the inclusive visible range.
 * - tasks land on `due_date` (null due dates are skipped)
 * - events land on the local calendar date of `starts_at`
 * - bills project onto `min(due_day, daysInMonth)` for every month that
 *   intersects the range (schema stores only a day-of-month)
 */
export function collectCalendarItems(
  sources: CalendarSources,
  startDate: IsoDate,
  endDate: IsoDate,
): CalendarItem[] {
  const items: CalendarItem[] = [];

  for (const task of sources.tasks) {
    if (!task.due_date || !isWithinRange(task.due_date, startDate, endDate)) continue;
    items.push({
      type: "task",
      id: task.id,
      sourceId: task.id,
      date: task.due_date,
      title: task.title,
      dueTime: task.due_time,
      timeLabel: formatTimeLabel(task.due_time),
      energy_level: task.energy_level,
      completed: task.completed,
    });
  }

  for (const event of sources.events) {
    const date = getLocalDateFromTimestamp(event.starts_at);
    if (!date || !isWithinRange(date, startDate, endDate)) continue;
    items.push({
      type: "event",
      id: event.id,
      sourceId: event.id,
      date,
      title: event.title,
      timeLabel: event.all_day ? null : formatLocalTimeFromTimestamp(event.starts_at),
      all_day: event.all_day,
      location: event.location,
      startsAt: event.starts_at,
      endsAt: event.ends_at,
    });
  }

  const startMonth = getMonthKeyFromIso(startDate);
  const endMonth = getMonthKeyFromIso(endDate);
  const monthKeys: string[] = [];
  let cursor = startMonth;
  while (cursor <= endMonth && monthKeys.length < 24) {
    monthKeys.push(cursor);
    cursor = shiftMonthKey(cursor, 1);
  }

  for (const monthKey of monthKeys) {
    const { year, month } = parseMonthKey(monthKey);
    const lastDay = daysInMonth(year, month);
    for (const bill of sources.bills) {
      if (bill.due_day === null || bill.due_day < 1 || bill.due_day > 31) continue;
      const day = Math.min(bill.due_day, lastDay);
      const date = `${monthKey}-${pad2(day)}`;
      if (!isWithinRange(date, startDate, endDate)) continue;
      items.push({
        type: "bill",
        id: `${bill.id}:${date}`,
        sourceId: bill.id,
        date,
        title: bill.name,
        amount: bill.amount,
        is_paid: bill.is_paid,
        recurrence: bill.recurrence,
      });
    }
  }

  return items;
}

const TYPE_ORDER: Record<CalendarItemType, number> = { task: 0, event: 1, bill: 2 };

function compareNullableAsc(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

function compareCalendarItems(a: CalendarItem, b: CalendarItem): number {
  if (a.type !== b.type) return TYPE_ORDER[a.type] - TYPE_ORDER[b.type];

  if (a.type === "task" && b.type === "task") {
    const timeComparison = compareNullableAsc(a.dueTime, b.dueTime);
    if (timeComparison !== 0) return timeComparison;
  }

  if (a.type === "event" && b.type === "event") {
    if (a.all_day !== b.all_day) return a.all_day ? -1 : 1;
    const startComparison =
      new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    if (startComparison !== 0) return startComparison;
  }

  const titleComparison = a.title.localeCompare(b.title, "en", { sensitivity: "base" });
  if (titleComparison !== 0) return titleComparison;

  return a.id.localeCompare(b.id);
}

/** Group items by local ISO date; within a day: tasks → events → bills. */
export function groupItemsByDate(items: CalendarItem[]): Record<IsoDate, CalendarItem[]> {
  const grouped: Record<IsoDate, CalendarItem[]> = {};

  for (const item of items) {
    const existing = grouped[item.date];
    if (existing) {
      existing.push(item);
    } else {
      grouped[item.date] = [item];
    }
  }

  for (const date of Object.keys(grouped)) {
    grouped[date]?.sort(compareCalendarItems);
  }

  return grouped;
}

/** Unique dot indicator types for a day, in fixed task → event → bill order. */
export function getDotsForTypes(items: CalendarItem[]): CalendarItemType[] {
  const present = new Set(items.map((item) => item.type));
  return DOT_TYPE_ORDER.filter((type) => present.has(type));
}

export type BillDotState = "paid" | "due";

/**
 * Paid-state for a day's bill dot: `"paid"` when every bill on the day is
 * marked paid, `"due"` when at least one is unpaid, `null` when there are no
 * bills on that day. Drives the Calendar grid's amber/green bill dot.
 */
export function getBillDotState(items: CalendarItem[]): BillDotState | null {
  const bills = items.filter((item): item is CalendarBillItem => item.type === "bill");
  if (bills.length === 0) return null;
  return bills.every((bill) => bill.is_paid) ? "paid" : "due";
}

/**
 * Build the monthly calendar grid (5 or 6 weeks × 7 days) honoring the
 * Sunday/Monday week start. Items are aggregated across the full visible
 * range, including leading/trailing days from adjacent months.
 */
export function buildMonthCalendar({
  monthKey,
  weekStartsOn,
  todayIso,
  sources,
}: BuildMonthCalendarInput): CalendarMonthModel {
  const { year, month } = parseMonthKey(monthKey);
  const firstOfMonth = `${monthKey}-01`;
  const firstWeekday = new Date(year, month - 1, 1).getDay(); // 0 = Sunday
  const weekOffset = weekStartsOn === "monday" ? 1 : 0;
  const leadingDays = (firstWeekday - weekOffset + 7) % 7;
  const totalDays = daysInMonth(year, month);
  const totalCells = Math.ceil((leadingDays + totalDays) / 7) * 7;

  const gridStart = addDaysIso(firstOfMonth, -leadingDays);
  const gridEnd = addDaysIso(gridStart, totalCells - 1);

  const items = collectCalendarItems(sources, gridStart, gridEnd);
  const byDate = groupItemsByDate(items);

  const cells: CalendarDayCell[] = [];
  for (let index = 0; index < totalCells; index += 1) {
    const date = addDaysIso(gridStart, index);
    const dayItems = byDate[date] ?? [];
    cells.push({
      date,
      dayNumber: parseIsoDateParts(date).day,
      isCurrentMonth: getMonthKeyFromIso(date) === monthKey,
      isToday: date === todayIso,
      items: dayItems,
      dots: getDotsForTypes(dayItems),
      totalCount: dayItems.length,
    });
  }

  const weeks: CalendarDayCell[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }

  return {
    monthKey,
    year,
    month,
    title: formatMonthTitle(year, month),
    weekdayLabels: getWeekdayLabels(weekStartsOn),
    weeks,
  };
}

/** Find the day cell for a date inside a built month model. */
export function findDayCell(model: CalendarMonthModel, dateIso: IsoDate): CalendarDayCell | null {
  for (const week of model.weeks) {
    for (const cell of week) {
      if (cell.date === dateIso) return cell;
    }
  }
  return null;
}

/** Normalize unknown thrown values into a user-facing calendar message. */
export function getCalendarErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while loading your calendar. Please try again.";
}
