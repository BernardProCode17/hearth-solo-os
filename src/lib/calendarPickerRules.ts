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

// ------------------------------------------------------------------
// Month / Year jump selectors (v1.5 UI 2)
// ------------------------------------------------------------------

/** Short month labels for the Month selector (value 1 = January). */
export const PICKER_MONTH_OPTIONS: { value: number; label: string }[] = MONTHS_SHORT.map(
  (label, index) => ({ value: index + 1, label }),
);

export interface PickerMonthParts {
  year: number;
  month: number;
}

/** Numeric year/month of a `YYYY-MM` month key (null when malformed). */
export function parsePickerMonthKey(monthKey: string): PickerMonthParts | null {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return null;
  return { year, month };
}

/** Numeric year of a month key (falls back when the key is malformed). */
export function getPickerYear(
  monthKey: string,
  fallbackYear: number = new Date().getFullYear(),
): number {
  return parsePickerMonthKey(monthKey)?.year ?? fallbackYear;
}

/** Numeric month (1–12) of a month key (falls back to January). */
export function getPickerMonth(monthKey: string): number {
  return parsePickerMonthKey(monthKey)?.month ?? 1;
}

export interface PickerYearRange {
  min: number;
  max: number;
}

/**
 * Selectable year bounds for the Year selector: 100 years back and 30 years
 * ahead of the wider of today / the currently browsed year (covers past
 * shifts and far-future ID expiries).
 */
export function getPickerYearRange(todayYear: number, pickerYear: number): PickerYearRange {
  const base = Number.isFinite(pickerYear) ? Math.max(todayYear, pickerYear) : todayYear;
  const low = Number.isFinite(pickerYear) ? Math.min(todayYear, pickerYear) : todayYear;
  return { min: low - 100, max: base + 30 };
}

/** Clamp a year into the selectable range. */
export function clampPickerYear(year: number, range: PickerYearRange): number {
  if (!Number.isFinite(year)) return range.min;
  return Math.min(range.max, Math.max(range.min, Math.round(year)));
}

/** Build a `YYYY-MM` month key from a year + month (month clamped 1–12). */
export function buildPickerMonthKey(year: number, month: number): string {
  const safeYear = Number.isFinite(year) ? Math.round(year) : new Date().getFullYear();
  const safeMonth = Math.min(12, Math.max(1, Number.isFinite(month) ? Math.round(month) : 1));
  return `${String(safeYear).padStart(4, "0")}-${pad2(safeMonth)}`;
}

/** Jump a month key to another month and/or year, keeping the other part. */
export function setPickerMonth(monthKey: string, next: Partial<PickerMonthParts>): string {
  const current = parsePickerMonthKey(monthKey) ?? {
    year: new Date().getFullYear(),
    month: 1,
  };
  return buildPickerMonthKey(next.year ?? current.year, next.month ?? current.month);
}

/** Years shown per page in the Year selector grid. */
export const PICKER_YEAR_PAGE_SIZE = 12;

/** Latest valid page start for a range + page size. */
function maxPickerYearPageStart(range: PickerYearRange, pageSize: number): number {
  return Math.max(range.min, range.max - pageSize + 1);
}

/** Align a page start to the year grid of the range so the anchor year is visible. */
export function getPickerYearPageStart(
  anchorYear: number,
  range: PickerYearRange,
  pageSize: number = PICKER_YEAR_PAGE_SIZE,
): number {
  const clamped = clampPickerYear(anchorYear, range);
  const start = range.min + Math.floor((clamped - range.min) / pageSize) * pageSize;
  return Math.min(start, maxPickerYearPageStart(range, pageSize));
}

/** Shift a year page start by `deltaPages` pages (clamped to the range). */
export function shiftPickerYearPage(
  start: number,
  deltaPages: number,
  range: PickerYearRange,
  pageSize: number = PICKER_YEAR_PAGE_SIZE,
): number {
  const next = start + deltaPages * pageSize;
  return Math.min(maxPickerYearPageStart(range, pageSize), Math.max(range.min, next));
}

/** Ascending list of the years in a page window (clamped to the range). */
export function buildPickerYearPage(
  start: number,
  range: PickerYearRange,
  pageSize: number = PICKER_YEAR_PAGE_SIZE,
): number[] {
  const safeStart = Math.min(
    Math.max(range.min, start),
    maxPickerYearPageStart(range, pageSize),
  );
  const end = Math.min(range.max, safeStart + pageSize - 1);
  const years: number[] = [];
  for (let year = safeStart; year <= end; year++) years.push(year);
  return years;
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
