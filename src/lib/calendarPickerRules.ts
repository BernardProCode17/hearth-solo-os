import type { IsoDate, IsoTimestamp } from "@/types/contracts";

/**
 * Pure rules for the lightweight calendar date picker (v1.2.1): month grids,
 * month navigation, ISO date validation/formatting, and local date <->
 * timestamp helpers for prefill. Zero runtime dependencies so the logic can be
 * executed directly with Node for verification.
 */

export const CALENDAR_WEEKDAY_HEADERS = ["S", "M", "T", "W", "T", "F", "S"] as const;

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

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

/** Parse `YYYY-MM-DD` into numeric parts; null when malformed or not a real date. */
export function parseIsoDateValue(value: string): IsoDateParts | null {
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function isValidIsoDate(value: string): boolean {
  return parseIsoDateValue(value) !== null;
}

/** Local calendar day of a Date as `YYYY-MM-DD`. */
export function toLocalIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayIso(now: Date = new Date()): IsoDate {
  return toLocalIsoDate(now);
}

/** "YYYY-MM" month key for an ISO date ("" when invalid). */
export function getMonthKeyForDate(iso: string): string {
  const parts = parseIsoDateValue(iso);
  if (!parts) return "";
  return `${parts.year}-${pad2(parts.month)}`;
}

/** Shift a `YYYY-MM` month key by `delta` months. */
export function shiftPickerMonth(monthKey: string, delta: number): string {
  const [yearPart, monthPart] = monthKey.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return monthKey;
  }
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (((total % 12) + 12) % 12) + 1;
  return `${nextYear}-${pad2(nextMonth)}`;
}

/** "December 2026" label for a `YYYY-MM` month key. */
export function getPickerMonthLabel(monthKey: string): string {
  const [yearPart, monthPart] = monthKey.split("-");
  const month = Number(monthPart);
  if (!Number.isFinite(month) || month < 1 || month > 12) return monthKey;
  return `${MONTHS_LONG[month - 1] ?? ""} ${yearPart}`;
}

export interface CalendarDayCell {
  iso: IsoDate;
  day: number;
  /** False for trailing/leading days borrowed from adjacent months. */
  inMonth: boolean;
}

/**
 * 42 calendar cells (6 weeks × 7 days, Sunday first) for a `YYYY-MM` month.
 * Leading/trailing cells belong to the adjacent months and are flagged
 * `inMonth: false` so the picker can grey them out.
 */
export function buildCalendarMonthCells(monthKey: string): CalendarDayCell[] {
  const [yearPart, monthPart] = monthKey.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return [];
  }

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const cells: CalendarDayCell[] = [];
  for (let index = 0; index < 42; index++) {
    const offset = index - firstWeekday;
    const date = new Date(Date.UTC(year, month - 1, 1 + offset));
    const cellYear = date.getUTCFullYear();
    const cellMonth = date.getUTCMonth() + 1;
    const cellDay = date.getUTCDate();
    cells.push({
      iso: `${cellYear}-${pad2(cellMonth)}-${pad2(cellDay)}`,
      day: cellDay,
      inMonth: cellYear === year && cellMonth === month,
    });
  }
  return cells;
}

/** Group 42 calendar cells into 6 week rows of 7. */
export function chunkCalendarWeeks(cells: CalendarDayCell[]): CalendarDayCell[][] {
  const weeks: CalendarDayCell[][] = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

/** Friendly field display, e.g. "Dec 26, 2026" ("" when unset/invalid). */
export function formatIsoDateDisplay(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = parseIsoDateValue(iso);
  if (!parts) return "";
  return `${MONTHS_SHORT[parts.month - 1] ?? ""} ${parts.day}, ${parts.year}`;
}

/** Local-noon timestamp for an ISO date (keeps the calendar day stable across time zones). */
export function isoDateToNoonTimestamp(iso: IsoDate): IsoTimestamp {
  const parts = parseIsoDateValue(iso);
  const base = parts ?? parseIsoDateValue(getTodayIso())!;
  return new Date(base.year, base.month - 1, base.day, 12, 0, 0, 0).toISOString();
}

/** ISO date of a stored timestamp's local calendar day ("" when unset/invalid). */
export function timestampToIsoDate(value: IsoTimestamp | null | undefined): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return toLocalIsoDate(parsed);
}
