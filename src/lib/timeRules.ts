/**
 * Pure time-field rules (v1.5.1): HH:MM parsing/normalization, 12-hour
 * display labels, Date <-> HH:MM conversion for the native time picker, and
 * option lists for the modal time sheet. Zero runtime dependencies so it can
 * be executed with Node.
 */

/** Minute granularity accepted by the picker and the time sheet. */
export type TimeMinuteStep = 1 | 2 | 3 | 4 | 5 | 6 | 10 | 12 | 15 | 20 | 30;
export const TIME_MINUTE_STEP_VALUES: TimeMinuteStep[] = [1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30];

/** Default time used when opening the picker for an empty field. */
export const DEFAULT_TIME_FIELD_VALUE = "09:00";

export type TimePeriod = "AM" | "PM";

export interface TimeValueParts {
  hour12: number;
  minute: number;
  period: TimePeriod;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Parse H:MM / HH:MM / HH:MM:SS into minutes since midnight (null when invalid). */
export function parseTimeValue(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  const hoursPart = match?.[1];
  const minutesPart = match?.[2];
  if (hoursPart === undefined || minutesPart === undefined) return null;
  return Number(hoursPart) * 60 + Number(minutesPart);
}

/** Normalize to HH:MM (null when empty or invalid). */
export function normalizeTimeValue(value: string | null | undefined): string | null {
  const minutes = parseTimeValue(value);
  if (minutes === null) return null;
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

export function isValidTimeValue(value: string | null | undefined): boolean {
  return parseTimeValue(value) !== null;
}

/** Build HH:MM from minutes since midnight (wraps across days). */
export function formatTimeValueFromMinutes(totalMinutes: number): string {
  const bounded = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(bounded / 60))}:${pad2(bounded % 60)}`;
}

/** 09:00 -> 9:00 AM; empty/invalid -> "". */
export function formatTimeValueDisplay(value: string | null | undefined): string {
  const minutes = parseTimeValue(value);
  if (minutes === null) return "";
  const hours24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const period: TimePeriod = hours24 >= 12 ? "PM" : "AM";
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hour12}:${pad2(minute)} ${period}`;
}

/**
 * 12-hour clock label for a stored HH:MM time ("09:00" -> "9:00 AM",
 * "15:00" -> "3:00 PM"); null when unset or invalid (v1.7.1).
 */
export function formatClockLabel(value: string | null | undefined): string | null {
  const display = formatTimeValueDisplay(value);
  return display.length > 0 ? display : null;
}

/** Split HH:MM into 12-hour picker parts (null when empty/invalid). */
export function splitTimeValue(value: string | null | undefined): TimeValueParts | null {
  const minutes = parseTimeValue(value);
  if (minutes === null) return null;
  const hours24 = Math.floor(minutes / 60);
  return {
    hour12: hours24 % 12 === 0 ? 12 : hours24 % 12,
    minute: minutes % 60,
    period: hours24 >= 12 ? "PM" : "AM",
  };
}

/** Join 12-hour picker parts back into HH:MM (24-hour). */
export function joinTimeValue(parts: TimeValueParts): string {
  const hour12 = clampInt(parts.hour12, 1, 12);
  const minute = clampInt(parts.minute, 0, 59);
  const base = hour12 % 12;
  const hours24 = parts.period === "PM" ? base + 12 : base;
  return `${pad2(hours24)}:${pad2(minute)}`;
}

/** Local device time -> HH:MM. */
export function dateToTimeValue(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** HH:MM -> Date on baseDate (today by default); empty/invalid -> fallback. */
export function timeValueToDate(
  value: string | null | undefined,
  baseDate: Date = new Date(),
  fallback: string = DEFAULT_TIME_FIELD_VALUE,
): Date {
  const minutes = parseTimeValue(value) ?? parseTimeValue(fallback) ?? 9 * 60;
  return new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    Math.floor(minutes / 60),
    minutes % 60,
    0,
    0,
  );
}

/** Snap a minute to the nearest step at or below it (keeps picker values valid). */
export function snapMinuteToStep(minute: number, step: TimeMinuteStep): number {
  const clamped = clampInt(minute, 0, 59);
  const snapped = Math.floor(clamped / step) * step;
  return Math.min(59, snapped);
}

/** 12-hour clock hours in the order a picker shows them: 12, 1, 2 ... 11. */
export function buildHourOptions(): number[] {
  return [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
}

/**
 * Minute options for the time sheet at the given step. currentMinute is kept
 * in the list (sorted) so an existing off-step value stays selectable.
 */
export function buildMinuteOptions(step: TimeMinuteStep, currentMinute?: number | null): number[] {
  const values = new Set<number>();
  for (let minute = 0; minute <= 59; minute += step) values.add(minute);
  if (
    typeof currentMinute === "number" &&
    Number.isFinite(currentMinute) &&
    currentMinute >= 0 &&
    currentMinute <= 59
  ) {
    values.add(Math.round(currentMinute));
  }
  return [...values].sort((a, b) => a - b);
}

export function buildPeriodOptions(): TimePeriod[] {
  return ["AM", "PM"];
}

/** Display text for a time field: 9:00 AM, or the placeholder when unset. */
export function getTimeFieldDisplayText(
  value: string | null | undefined,
  placeholder: string,
): string {
  return formatTimeValueDisplay(value) || placeholder;
}
