import { getMonthKeyFromIso, shiftMonthKey } from "@/lib/budgetRules";
import { formatCAD } from "@/lib/formatCAD";
import {
  parseCurrencyInput,
  parseDecimalInput,
  parseIsoDateInput,
  parseTimeInput,
} from "@/lib/quickCreateRules";
import { formatShortDate } from "@/lib/taskRules";
import { formatClockLabel } from "@/lib/timeRules";
import type {
  IsoDate,
  IsoTime,
  IsoTimestamp,
  JobScheduleEntry,
  WorkJobType,
  WorkPayFrequency,
  WorkPayType,
} from "@/types/contracts";

/**
 * Pure Work & Income Tracker rules (v1.2): job / shift option lists, editable
 * tax + deduction estimates prefilled from the Profile province, monthly pay
 * math (hourly / per-shift / annual salary), next-payday recurrence, and
 * draft validation / payload builders. Zero runtime side effects so the logic
 * can be executed directly with Node for verification.
 */

export const JOB_TYPE_OPTIONS: { value: WorkJobType; label: string }[] = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "gig", label: "Gig / side job" },
  { value: "other", label: "Other" },
];

export const PAY_TYPE_OPTIONS: { value: WorkPayType; label: string }[] = [
  { value: "hourly", label: "Hourly" },
  { value: "salary", label: "Salary" },
  { value: "per_shift", label: "Per shift" },
];

export const PAY_FREQUENCY_OPTIONS: { value: WorkPayFrequency; label: string }[] = [
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Biweekly" },
  { value: "semi_monthly", label: "Semi-monthly" },
  { value: "monthly", label: "Monthly" },
];

export function getJobTypeLabel(jobType: WorkJobType | string): string {
  return JOB_TYPE_OPTIONS.find((option) => option.value === jobType)?.label ?? "Other";
}

export function getPayTypeLabel(payType: WorkPayType | string): string {
  return PAY_TYPE_OPTIONS.find((option) => option.value === payType)?.label ?? "Hourly";
}

export function getPayFrequencyLabel(frequency: WorkPayFrequency | string): string {
  return PAY_FREQUENCY_OPTIONS.find((option) => option.value === frequency)?.label ?? "Biweekly";
}

/** Input label for the job's pay rate field. */
export function getPayRateLabel(payType: WorkPayType): string {
  if (payType === "salary") return "Annual salary (CAD)";
  if (payType === "per_shift") return "Amount per shift (CAD)";
  return "Hourly rate (CAD)";
}

/**
 * Rough combined federal + provincial/territorial income-tax estimates
 * (percent, lowest bracket) used only to PREFILL a job's editable
 * `income_tax_pct`. Not payroll-grade tax advice — CPP/EI/union/benefits are
 * entered separately in the deduction fields.
 */
export const INCOME_TAX_ESTIMATE_BY_REGION: Record<string, number> = {
  AB: 25,
  BC: 20.1,
  MB: 25.8,
  NB: 24.4,
  NL: 23.7,
  NS: 23.8,
  NT: 20.9,
  NU: 19,
  ON: 20.05,
  PE: 24.5,
  QC: 30,
  SK: 25.5,
  YT: 21.4,
};

export const DEFAULT_INCOME_TAX_ESTIMATE_PCT = 20;

/** Province/territory income-tax estimate (percent) for the Profile region. */
export function getDefaultIncomeTaxPct(regionCode: string | null | undefined): number {
  const normalized = (regionCode ?? "").trim().toUpperCase();
  const estimate = INCOME_TAX_ESTIMATE_BY_REGION[normalized];
  return estimate !== undefined ? estimate : DEFAULT_INCOME_TAX_ESTIMATE_PCT;
}

/** Hint shown next to the job's income tax field, e.g. "BC estimate 20.1% · editable". */
export function formatIncomeTaxEstimateHint(regionCode: string | null | undefined): string {
  const normalized = (regionCode ?? "").trim().toUpperCase();
  const pct = getDefaultIncomeTaxPct(normalized);
  if (normalized.length > 0 && INCOME_TAX_ESTIMATE_BY_REGION[normalized] !== undefined) {
    return `${normalized} estimate ${pct}% · based on your Profile province, editable`;
  }
  return `Default estimate ${pct}% · editable`;
}

export function formatPercentValue(pct: number): string {
  if (!Number.isFinite(pct)) return "0";
  return String(Math.round(pct * 1000) / 1000);
}

// ------------------------------------------------------------------
// Date helpers (local calendar-day ISO strings, UTC-safe arithmetic)
// ------------------------------------------------------------------

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function parseIsoDateParts(iso: IsoDate): { year: number; month: number; day: number } {
  const [yearPart, monthPart, dayPart] = iso.split("-");
  return { year: Number(yearPart), month: Number(monthPart), day: Number(dayPart) };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function makeIsoDate(year: number, month: number, day: number): IsoDate {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function addDaysToIso(iso: IsoDate, days: number): IsoDate {
  const { year, month, day } = parseIsoDateParts(iso);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return makeIsoDate(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

/** Whole days from `fromIso` to `toIso` (positive when `toIso` is later). */
export function diffDaysIso(fromIso: IsoDate, toIso: IsoDate): number {
  const from = parseIsoDateParts(fromIso);
  const to = parseIsoDateParts(toIso);
  const fromMs = Date.UTC(from.year, from.month - 1, from.day);
  const toMs = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((toMs - fromMs) / 86_400_000);
}

function addMonthsClamped(iso: IsoDate, months: number): IsoDate {
  const { year, month, day } = parseIsoDateParts(iso);
  const total = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (((total % 12) + 12) % 12) + 1;
  return makeIsoDate(nextYear, nextMonth, Math.min(day, daysInMonth(nextYear, nextMonth)));
}

// ------------------------------------------------------------------
// Shapes
// ------------------------------------------------------------------

export interface JobLike {
  id: string;
  name: string;
  job_type: WorkJobType;
  pay_type: WorkPayType;
  pay_rate: number;
  pay_frequency: WorkPayFrequency;
  next_payday: IsoDate | null;
  deductions_pct: number;
  deductions_fixed: number;
  income_tax_pct: number;
  is_active: boolean;
}

export interface ShiftLike {
  id: string;
  job_id: string;
  work_date: IsoDate;
  hours_worked: number;
  /** Unpaid break minutes deducted from paid hours (migration 012). */
  break_minutes?: number | null;
  /** True when the shift ended early (unpaid minutes deducted). */
  left_early?: boolean | null;
  /** Unpaid early-leave minutes when `left_early` is true. */
  left_early_minutes?: number | null;
  notes?: string | null;
  created_at?: IsoTimestamp;
}

export interface JobMonthBreakdown {
  jobId: string;
  name: string;
  payType: WorkPayType;
  hours: number;
  shiftCount: number;
  gross: number;
  incomeTax: number;
  deductionsPct: number;
  deductionsFixed: number;
  totalDeductions: number;
  net: number;
}

export interface MonthTotals {
  monthKey: string;
  hours: number;
  shiftCount: number;
  gross: number;
  incomeTax: number;
  deductionsPct: number;
  deductionsFixed: number;
  totalDeductions: number;
  net: number;
}

export interface NextPaydayEntry {
  jobId: string;
  name: string;
  payday: IsoDate;
  isSoonest: boolean;
}

export interface WorkSummary {
  currentMonthKey: string;
  lastMonthKey: string;
  activeJobCount: number;
  archivedJobCount: number;
  thisMonth: MonthTotals;
  lastMonth: MonthTotals;
  perJob: JobMonthBreakdown[];
  /** Soonest upcoming payday across active jobs (ISO date) or null. */
  nextPayday: IsoDate | null;
  /** Every active job with a payday, soonest first. */
  nextPaydays: NextPaydayEntry[];
}

// ------------------------------------------------------------------
// Pay math (integer cents)
// ------------------------------------------------------------------

function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

function clampPct(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.min(100, Math.max(0, pct));
}

/** Quick-pick early-leave minutes offered by the Work shift dropdown (v1.8.0). */
export const EARLY_LEAVE_MINUTE_PRESETS = ["15", "30", "45", "60", "90"] as const;

/**
 * Dropdown value for the Left early minutes picker (v1.8.0): "" when left
 * early without minutes, a preset ("15" / "30" / "45" / "60" / "90") when it
 * matches, else "custom" (the form reveals a number field).
 */
export function resolveEarlyLeaveDropdownValue(minutes: string): string {
  const trimmed = minutes.trim();
  if (trimmed.length === 0) return "";
  return (EARLY_LEAVE_MINUTE_PRESETS as readonly string[]).includes(trimmed) ? trimmed : "custom";
}

/** True when the value is "" or one of the early-leave presets (not custom). */
export function isEarlyLeavePresetValue(minutes: string): boolean {
  return resolveEarlyLeaveDropdownValue(minutes) !== "custom";
}

/**
 * Paid hours for a shift: hours worked minus unpaid break minutes and (when
 * `left_early` is true) unpaid early-leave minutes, clamped at 0.
 */
export function getShiftPaidHours(
  shift: Pick<ShiftLike, "hours_worked"> &
    Partial<Pick<ShiftLike, "break_minutes" | "left_early" | "left_early_minutes">>,
): number {
  const workedMinutes = Math.round(
    (Number.isFinite(shift.hours_worked) ? Math.max(0, shift.hours_worked) : 0) * 60,
  );
  const breakMinutes = Math.max(0, Math.round(shift.break_minutes ?? 0));
  const earlyMinutes = shift.left_early ? Math.max(0, Math.round(shift.left_early_minutes ?? 0)) : 0;
  const paidMinutes = Math.max(0, workedMinutes - breakMinutes - earlyMinutes);
  return Math.round((paidMinutes / 60) * 100) / 100;
}

export function getShiftsForJobInMonth(
  shifts: ShiftLike[],
  jobId: string,
  monthKey: string,
): { shifts: ShiftLike[]; hours: number; shiftCount: number } {
  const matched = shifts.filter(
    (shift) => shift.job_id === jobId && getMonthKeyFromIso(shift.work_date) === monthKey,
  );
  // `hours` is PAID hours (breaks / early-leave minutes already deducted).
  const hours =
    Math.round(matched.reduce((sum, shift) => sum + getShiftPaidHours(shift), 0) * 100) / 100;
  return { shifts: matched, hours, shiftCount: matched.length };
}

/**
 * Monthly gross (cents) for one job:
 * - hourly: Σ hours worked in the month × pay_rate
 * - per_shift: shift count in the month × pay_rate
 * - salary: annual salary ÷ 12 (accrues for every month the job is active)
 */
export function getMonthlyGrossCents(job: JobLike, monthKey: string, shifts: ShiftLike[]): number {
  if (job.pay_type === "salary") {
    return Math.round(toCents(job.pay_rate) / 12);
  }
  const rateCents = toCents(job.pay_rate);
  const matched = shifts.filter(
    (shift) => shift.job_id === job.id && getMonthKeyFromIso(shift.work_date) === monthKey,
  );
  if (job.pay_type === "per_shift") {
    return matched.length * rateCents;
  }
  const rawCents = matched.reduce((sum, shift) => sum + getShiftPaidHours(shift) * rateCents, 0);
  return Math.round(rawCents);
}

/** Full month breakdown for one job (gross → tax + % deductions + fixed → net). */
export function getJobMonthBreakdown(
  job: JobLike,
  shifts: ShiftLike[],
  monthKey: string,
): JobMonthBreakdown {
  const { hours, shiftCount } = getShiftsForJobInMonth(shifts, job.id, monthKey);
  const grossCents = getMonthlyGrossCents(job, monthKey, shifts);
  const incomeTaxCents = Math.round((grossCents * clampPct(job.income_tax_pct)) / 100);
  const deductionsPctCents = Math.round((grossCents * clampPct(job.deductions_pct)) / 100);
  const deductionsFixedCents = toCents(Math.max(0, job.deductions_fixed));
  const totalDeductionsCents = incomeTaxCents + deductionsPctCents + deductionsFixedCents;
  const netCents = Math.max(0, grossCents - totalDeductionsCents);

  return {
    jobId: job.id,
    name: job.name,
    payType: job.pay_type,
    hours,
    shiftCount,
    gross: fromCents(grossCents),
    incomeTax: fromCents(incomeTaxCents),
    deductionsPct: fromCents(deductionsPctCents),
    deductionsFixed: fromCents(deductionsFixedCents),
    totalDeductions: fromCents(totalDeductionsCents),
    net: fromCents(netCents),
  };
}

// ------------------------------------------------------------------
// Next payday
// ------------------------------------------------------------------

function stepNextPayday(anchor: IsoDate, frequency: WorkPayFrequency): IsoDate | null {
  if (frequency === "weekly") return addDaysToIso(anchor, 7);
  if (frequency === "biweekly") return addDaysToIso(anchor, 14);
  if (frequency === "monthly") return addMonthsClamped(anchor, 1);
  // Semi-monthly: paid on the 1st and 16th of each month.
  const { year, month, day } = parseIsoDateParts(anchor);
  if (day < 16) return makeIsoDate(year, month, 16);
  const nextMonthTotal = year * 12 + (month - 1) + 1;
  const nextYear = Math.floor(nextMonthTotal / 12);
  const nextMonth = (((nextMonthTotal % 12) + 12) % 12) + 1;
  return makeIsoDate(nextYear, nextMonth, 1);
}

/**
 * Payday one period before `anchor` (v1.9.0, Batch 3): used to walk back
 * through previous pay cycles. Mirrors `stepNextPayday` in reverse.
 */
function stepPreviousPayday(anchor: IsoDate, frequency: WorkPayFrequency): IsoDate | null {
  if (frequency === "weekly") return addDaysToIso(anchor, -7);
  if (frequency === "biweekly") return addDaysToIso(anchor, -14);
  if (frequency === "monthly") return addMonthsClamped(anchor, -1);
  // Semi-monthly: paid on the 1st and 16th of each month.
  const { year, month, day } = parseIsoDateParts(anchor);
  if (day >= 16) return makeIsoDate(year, month, 1);
  const prevMonthTotal = year * 12 + (month - 1) - 1;
  const prevYear = Math.floor(prevMonthTotal / 12);
  const prevMonth = (((prevMonthTotal % 12) + 12) % 12) + 1;
  return makeIsoDate(prevYear, prevMonth, 16);
}

/**
 * Next payday (>= today) for a job, advancing from its `next_payday` anchor
 * by `pay_frequency` until the date lands on or after today. Null when the
 * job has no anchor date.
 */
export function getNextPayday(
  job: Pick<JobLike, "next_payday" | "pay_frequency">,
  todayIso: IsoDate,
): IsoDate | null {
  const anchor = job.next_payday;
  if (!anchor) return null;
  if (anchor >= todayIso) return anchor;

  let candidate = anchor;
  for (let step = 0; step < 600; step++) {
    // Monthly steps stay anchored to the original day-of-month (a 31st anchor
    // clamps to Feb 28 but returns to Mar 31 instead of drifting to the 28th).
    const next =
      job.pay_frequency === "monthly"
        ? addMonthsClamped(anchor, step + 1)
        : stepNextPayday(candidate, job.pay_frequency);
    if (!next) return null;
    candidate = next;
    if (candidate >= todayIso) return candidate;
  }
  return null;
}

/** Friendly countdown label, e.g. "Today", "Tomorrow", "In 5 days". */
export function getPaydayCountdownLabel(paydayIso: IsoDate, todayIso: IsoDate): string {
  const days = diffDaysIso(todayIso, paydayIso);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

// ------------------------------------------------------------------
// Summary across all active jobs
// ------------------------------------------------------------------

function sumMonthTotals(monthKey: string, rows: JobMonthBreakdown[]): MonthTotals {
  let hours = 0;
  let shiftCount = 0;
  let grossCents = 0;
  let incomeTaxCents = 0;
  let deductionsPctCents = 0;
  let deductionsFixedCents = 0;
  let totalDeductionsCents = 0;
  let netCents = 0;
  for (const row of rows) {
    hours += row.hours;
    shiftCount += row.shiftCount;
    grossCents += toCents(row.gross);
    incomeTaxCents += toCents(row.incomeTax);
    deductionsPctCents += toCents(row.deductionsPct);
    deductionsFixedCents += toCents(row.deductionsFixed);
    totalDeductionsCents += toCents(row.totalDeductions);
    netCents += toCents(row.net);
  }
  return {
    monthKey,
    hours: Math.round(hours * 100) / 100,
    shiftCount,
    gross: fromCents(grossCents),
    incomeTax: fromCents(incomeTaxCents),
    deductionsPct: fromCents(deductionsPctCents),
    deductionsFixed: fromCents(deductionsFixedCents),
    totalDeductions: fromCents(totalDeductionsCents),
    net: fromCents(netCents),
  };
}

/** Summary header across ALL active jobs: this/last month + next paydays. */
export function buildWorkSummary(input: {
  jobs: JobLike[];
  shifts: ShiftLike[];
  todayIso: IsoDate;
}): WorkSummary {
  const currentMonthKey = getMonthKeyFromIso(input.todayIso);
  const lastMonthKey = shiftMonthKey(currentMonthKey, -1);

  const activeJobs = input.jobs.filter((job) => job.is_active);
  const perJob = activeJobs.map((job) =>
    getJobMonthBreakdown(job, input.shifts, currentMonthKey),
  );
  const lastMonthRows = activeJobs.map((job) =>
    getJobMonthBreakdown(job, input.shifts, lastMonthKey),
  );

  const withPayday: NextPaydayEntry[] = [];
  for (const job of activeJobs) {
    const payday = getNextPayday(job, input.todayIso);
    if (!payday) continue;
    withPayday.push({ jobId: job.id, name: job.name, payday, isSoonest: false });
  }
  withPayday.sort((a, b) => {
    if (a.payday !== b.payday) return a.payday < b.payday ? -1 : 1;
    return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  });
  const nextPaydays = withPayday.map((entry, index) => ({ ...entry, isSoonest: index === 0 }));

  return {
    currentMonthKey,
    lastMonthKey,
    activeJobCount: activeJobs.length,
    archivedJobCount: input.jobs.length - activeJobs.length,
    thisMonth: sumMonthTotals(currentMonthKey, perJob),
    lastMonth: sumMonthTotals(lastMonthKey, lastMonthRows),
    perJob: [...perJob].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" })),
    nextPayday: nextPaydays[0]?.payday ?? null,
    nextPaydays,
  };
}

// ------------------------------------------------------------------
// Display helpers
// ------------------------------------------------------------------

export function formatHours(hours: number): string {
  if (!Number.isFinite(hours)) return "0 h";
  return `${Math.round(hours * 100) / 100} h`;
}

/** One-line pay description, e.g. "$22.00/h · Biweekly" or "$54,000.00/yr · Monthly". */
export function formatPaySummary(job: JobLike): string {
  const frequency = getPayFrequencyLabel(job.pay_frequency);
  if (job.pay_type === "salary") return `${formatCAD(job.pay_rate)}/yr · ${frequency}`;
  if (job.pay_type === "per_shift") return `${formatCAD(job.pay_rate)}/shift · ${frequency}`;
  return `${formatCAD(job.pay_rate)}/hr · ${frequency}`;
}

/** Active jobs first (name-sorted), then archived jobs (name-sorted). */
export function sortJobsForWork<T extends JobLike>(jobs: T[]): T[] {
  return [...jobs].sort((a, b) => {
    if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
    return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  });
}

export interface RecentShiftEntry<T extends ShiftLike = ShiftLike> {
  shift: T;
  jobName: string;
  jobArchived: boolean;
}

/** Shifts newest first (work_date desc, created_at desc), capped at `limit`. */
export function selectRecentShifts<T extends ShiftLike>(
  shifts: T[],
  jobs: JobLike[],
  limit = 12,
): RecentShiftEntry<T>[] {
  const jobById = new Map(jobs.map((job) => [job.id, job]));
  return [...shifts]
    .sort((a, b) => {
      if (a.work_date !== b.work_date) return a.work_date < b.work_date ? 1 : -1;
      const aCreated = a.created_at ?? "";
      const bCreated = b.created_at ?? "";
      if (aCreated !== bCreated) return aCreated < bCreated ? 1 : -1;
      return a.id.localeCompare(b.id);
    })
    .slice(0, Math.max(0, limit))
    .map((shift) => {
      const job = jobById.get(shift.job_id);
      return {
        shift,
        jobName: job?.name ?? "Removed job",
        jobArchived: job ? !job.is_active : false,
      };
    });
}

export function getWorkErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while updating Work. Please try again.";
}

// ------------------------------------------------------------------
// Job schedule entries (v1.7.0, migration 019 — calendar multi-date picker)
// ------------------------------------------------------------------

export const MAX_JOB_SCHEDULE_ENTRIES = 20;

export type ScheduleEntriesResult =
  | { ok: true; entries: JobScheduleEntry[] }
  | { ok: false; error: string };

/** Validate + normalize picked schedule entries (dates, HH:MM times, one per date, sorted). */
export function validateScheduleEntries(entries: JobScheduleEntry[]): ScheduleEntriesResult {
  if (!Array.isArray(entries)) return { ok: true, entries: [] };
  if (entries.length > MAX_JOB_SCHEDULE_ENTRIES) {
    return { ok: false, error: `Keep up to ${MAX_JOB_SCHEDULE_ENTRIES} schedule dates per job.` };
  }
  const seenDates = new Set<string>();
  const cleaned: JobScheduleEntry[] = [];
  for (const entry of entries) {
    const dateResult = parseIsoDateInput(entry.date ?? "");
    if (dateResult.error !== null || dateResult.value === null) {
      return { ok: false, error: "Each schedule date needs a valid date." };
    }
    let startTime: IsoTime | null = null;
    let endTime: IsoTime | null = null;
    if (entry.start_time && entry.start_time.trim().length > 0) {
      const startResult = parseTimeInput(entry.start_time);
      if (startResult.error !== null || startResult.value === null) {
        return { ok: false, error: "Enter schedule times as HH:MM." };
      }
      startTime = startResult.value;
    }
    if (entry.end_time && entry.end_time.trim().length > 0) {
      const endResult = parseTimeInput(entry.end_time);
      if (endResult.error !== null || endResult.value === null) {
        return { ok: false, error: "Enter schedule times as HH:MM." };
      }
      endTime = endResult.value;
    }
    if (startTime && endTime && endTime <= startTime) {
      return { ok: false, error: "End time must be after the start time." };
    }
    if (seenDates.has(dateResult.value)) {
      return { ok: false, error: "Each schedule date can only be added once." };
    }
    seenDates.add(dateResult.value);
    cleaned.push({
      id: entry.id && entry.id.trim().length > 0 ? entry.id : `sched_${dateResult.value}`,
      date: dateResult.value,
      start_time: startTime,
      end_time: endTime,
      note: entry.note && entry.note.trim().length > 0 ? entry.note.trim() : null,
    });
  }
  cleaned.sort((a, b) => a.date.localeCompare(b.date));
  return { ok: true, entries: cleaned };
}

/** Sanitize a stored `schedule_entries` JSON value into typed entries. */
export function parseScheduleEntries(value: unknown): JobScheduleEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: JobScheduleEntry[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<JobScheduleEntry>;
    const dateResult = parseIsoDateInput(typeof item.date === "string" ? item.date : "");
    if (dateResult.error !== null || dateResult.value === null) continue;
    entries.push({
      id: typeof item.id === "string" && item.id.length > 0 ? item.id : `sched_${dateResult.value}`,
      date: dateResult.value,
      start_time: typeof item.start_time === "string" && item.start_time.length > 0 ? item.start_time : null,
      end_time: typeof item.end_time === "string" && item.end_time.length > 0 ? item.end_time : null,
      note: typeof item.note === "string" && item.note.trim().length > 0 ? item.note.trim() : null,
    });
  }
  entries.sort((a, b) => a.date.localeCompare(b.date));
  return entries;
}

/** `"9:00 AM – 5:00 PM"`, `"9:00 AM"`, or `"Time TBD"` for a schedule entry (12-hour, v1.7.1). */
export function formatScheduleEntryTime(entry: Pick<JobScheduleEntry, "start_time" | "end_time">): string {
  const start = formatClockLabel(entry.start_time);
  const end = formatClockLabel(entry.end_time);
  if (start && end) return `${start} – ${end}`;
  if (start) return start;
  if (end) return `Until ${end}`;
  return "Time TBD";
}

/**
 * Live helper for the schedule picker when the picked end time is not after
 * the start time (v1.7.1). Returns null while the pair is fine or incomplete.
 */
export function getScheduleTimeHint(
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): string | null {
  const startText = (startTime ?? "").trim();
  const endText = (endTime ?? "").trim();
  if (startText.length === 0 || endText.length === 0) return null;
  const start = parseTimeInput(startText);
  const end = parseTimeInput(endText);
  if (start.value === null || end.value === null) return null;
  if (end.value > start.value) return null;
  return "End time is before the start time. For an overnight shift, end at 11:55 PM and add a note like “overnight”.";
}

/** `"Mon, Jun 3 · 9:00 AM – 5:00 PM"` for an entry (falls back to the raw date). */
export function formatScheduleEntryLabel(entry: JobScheduleEntry, todayIso: IsoDate): string {
  return `${formatShortDate(entry.date, todayIso)} · ${formatScheduleEntryTime(entry)}`;
}

/** Entries on or after today, soonest first. */
export function getUpcomingScheduleEntries(
  entries: JobScheduleEntry[] | null | undefined,
  todayIso: IsoDate,
): JobScheduleEntry[] {
  return parseScheduleEntries(entries ?? [])
    .filter((entry) => entry.date >= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Soonest upcoming schedule entry (or null). */
export function getNextScheduleEntry(
  entries: JobScheduleEntry[] | null | undefined,
  todayIso: IsoDate,
): JobScheduleEntry | null {
  return getUpcomingScheduleEntries(entries, todayIso)[0] ?? null;
}

// ------------------------------------------------------------------
// Drafts + validation
// ------------------------------------------------------------------

export interface JobDraftInput {
  name: string;
  jobType: WorkJobType;
  location: string;
  scheduleNotes: string;
  /** Multi-date/time schedule picked from the calendar (v1.7.0, migration 019). */
  scheduleEntries: JobScheduleEntry[];
  payType: WorkPayType;
  /** Pay rate input (hourly rate / annual salary / per shift). */
  payRate: string;
  payFrequency: WorkPayFrequency;
  /** Optional ISO date (YYYY-MM-DD). */
  nextPayday: string;
  /** Optional next scheduled / reminder date (ISO date, migration 012). */
  scheduleDate: string;
  incomeTaxPct: string;
  deductionsPct: string;
  deductionsFixed: string;
  isActive: boolean;
}

export interface JobPayload {
  name: string;
  job_type: WorkJobType;
  location: string | null;
  schedule_notes: string | null;
  schedule_entries: JobScheduleEntry[];
  pay_type: WorkPayType;
  pay_rate: number;
  pay_frequency: WorkPayFrequency;
  next_payday: IsoDate | null;
  schedule_date: IsoDate | null;
  deductions_pct: number;
  deductions_fixed: number;
  income_tax_pct: number;
  is_active: boolean;
}

export interface ShiftDraftInput {
  jobId: string;
  workDate: string;
  hours: string;
  /** Unpaid break minutes input (whole minutes; blank = 0). */
  breakMinutes: string;
  leftEarly: boolean;
  /** Optional unpaid early-leave minutes input (whole minutes; blank = 0). */
  leftEarlyMinutes: string;
  notes: string;
}

export interface ShiftPayload {
  job_id: string;
  work_date: IsoDate;
  hours_worked: number;
  break_minutes: number;
  left_early: boolean;
  left_early_minutes: number;
  notes: string | null;
}

export type WorkDraftResult<T> = { ok: true; payload: T } | { ok: false; error: string };

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parsePercentValue(input: string): { value: number | null; error: string | null } {
  const cleaned = input.trim().replace(/%/g, "").replace(/,/g, "").trim();
  if (cleaned.length === 0) return { value: 0, error: null };
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    return { value: null, error: "Enter a percentage between 0 and 100." };
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    return { value: null, error: "Enter a percentage between 0 and 100." };
  }
  return { value: Math.round(value * 1000) / 1000, error: null };
}

/** Default draft for a new job, prefilling income tax from the Profile province. */
export function buildNewJobDraft(regionCode: string | null | undefined): JobDraftInput {
  return {
    name: "",
    jobType: "part_time",
    location: "",
    scheduleNotes: "",
    scheduleEntries: [],
    payType: "hourly",
    payRate: "",
    payFrequency: "biweekly",
    nextPayday: "",
    scheduleDate: "",
    incomeTaxPct: formatPercentValue(getDefaultIncomeTaxPct(regionCode)),
    deductionsPct: "0",
    deductionsFixed: "0",
    isActive: true,
  };
}

/** Row shape accepted by the Edit Job draft builder. */
export interface JobDraftSource {
  name: string;
  job_type: WorkJobType;
  location?: string | null;
  schedule_notes?: string | null;
  schedule_entries?: JobScheduleEntry[] | null;
  pay_type: WorkPayType;
  pay_rate: number;
  pay_frequency: WorkPayFrequency;
  next_payday: IsoDate | null;
  schedule_date?: IsoDate | null;
  income_tax_pct: number;
  deductions_pct: number;
  deductions_fixed: number;
  is_active: boolean;
}

/** Prefill an Edit Job draft from a row (new-job defaults + region estimate when null). */
export function buildJobDraft(
  row: JobDraftSource | null,
  regionCode: string | null | undefined,
): JobDraftInput {
  if (!row) return buildNewJobDraft(regionCode);
  return {
    name: row.name,
    jobType: row.job_type,
    location: row.location ?? "",
    scheduleNotes: row.schedule_notes ?? "",
    scheduleEntries: parseScheduleEntries(row.schedule_entries ?? []),
    payType: row.pay_type,
    payRate: String(row.pay_rate),
    payFrequency: row.pay_frequency,
    nextPayday: row.next_payday ?? "",
    scheduleDate: row.schedule_date ?? "",
    incomeTaxPct: formatPercentValue(row.income_tax_pct),
    deductionsPct: formatPercentValue(row.deductions_pct),
    deductionsFixed: String(row.deductions_fixed),
    isActive: row.is_active,
  };
}

export function validateJobDraft(draft: JobDraftInput): WorkDraftResult<JobPayload> {
  const name = draft.name.trim();
  if (name.length === 0) return { ok: false, error: "Enter a job name." };

  if (!JOB_TYPE_OPTIONS.some((option) => option.value === draft.jobType)) {
    return { ok: false, error: "Choose a job type." };
  }
  if (!PAY_TYPE_OPTIONS.some((option) => option.value === draft.payType)) {
    return { ok: false, error: "Choose a pay type." };
  }
  if (!PAY_FREQUENCY_OPTIONS.some((option) => option.value === draft.payFrequency)) {
    return { ok: false, error: "Choose a pay frequency." };
  }

  const rateResult = parseCurrencyInput(draft.payRate);
  if (rateResult.error !== null || rateResult.value === null) {
    const message =
      rateResult.error === "Enter an amount."
        ? "Enter a pay rate of 0 or more."
        : (rateResult.error ?? "Enter a pay rate of 0 or more.");
    return { ok: false, error: message };
  }

  let nextPayday: IsoDate | null = null;
  if (draft.nextPayday.trim().length > 0) {
    const dateResult = parseIsoDateInput(draft.nextPayday);
    if (dateResult.error !== null || dateResult.value === null) {
      return { ok: false, error: dateResult.error ?? "Enter a date as YYYY-MM-DD." };
    }
    nextPayday = dateResult.value;
  }

  let scheduleDate: IsoDate | null = null;
  if (draft.scheduleDate.trim().length > 0) {
    const scheduleResult = parseIsoDateInput(draft.scheduleDate);
    if (scheduleResult.error !== null || scheduleResult.value === null) {
      return { ok: false, error: scheduleResult.error ?? "Enter a date as YYYY-MM-DD." };
    }
    scheduleDate = scheduleResult.value;
  }

  const scheduleEntriesResult = validateScheduleEntries(draft.scheduleEntries ?? []);
  if (!scheduleEntriesResult.ok) {
    return { ok: false, error: scheduleEntriesResult.error };
  }

  const incomeTax = parsePercentValue(draft.incomeTaxPct);
  if (incomeTax.error !== null || incomeTax.value === null) {
    return { ok: false, error: incomeTax.error ?? "Enter a percentage between 0 and 100." };
  }
  const deductionsPct = parsePercentValue(draft.deductionsPct);
  if (deductionsPct.error !== null || deductionsPct.value === null) {
    return { ok: false, error: deductionsPct.error ?? "Enter a percentage between 0 and 100." };
  }

  let deductionsFixed = 0;
  if (draft.deductionsFixed.trim().length > 0) {
    const fixedResult = parseCurrencyInput(draft.deductionsFixed);
    if (fixedResult.error !== null || fixedResult.value === null) {
      return { ok: false, error: fixedResult.error ?? "Enter a fixed deduction of 0 or more." };
    }
    deductionsFixed = fixedResult.value;
  }

  return {
    ok: true,
    payload: {
      name,
      job_type: draft.jobType,
      location: trimmedOrNull(draft.location),
      schedule_notes: trimmedOrNull(draft.scheduleNotes),
      schedule_entries: scheduleEntriesResult.entries,
      pay_type: draft.payType,
      pay_rate: rateResult.value,
      pay_frequency: draft.payFrequency,
      next_payday: nextPayday,
      schedule_date: scheduleDate,
      deductions_pct: deductionsPct.value,
      deductions_fixed: deductionsFixed,
      income_tax_pct: incomeTax.value,
      is_active: draft.isActive,
    },
  };
}

export function buildNewShiftDraft(
  defaultJobId: string | null,
  todayIso: IsoDate,
): ShiftDraftInput {
  return {
    jobId: defaultJobId ?? "",
    workDate: todayIso,
    hours: "",
    breakMinutes: "0",
    leftEarly: false,
    leftEarlyMinutes: "",
    notes: "",
  };
}

export function buildShiftDraft(
  shift: ShiftLike | null,
  defaultJobId: string | null,
  todayIso: IsoDate,
): ShiftDraftInput {
  if (!shift) return buildNewShiftDraft(defaultJobId, todayIso);
  const leftEarly = Boolean(shift.left_early);
  return {
    jobId: shift.job_id,
    workDate: shift.work_date,
    hours: String(shift.hours_worked),
    breakMinutes: String(Math.max(0, Math.round(shift.break_minutes ?? 0))),
    leftEarly,
    leftEarlyMinutes:
      leftEarly && (shift.left_early_minutes ?? 0) > 0
        ? String(Math.round(shift.left_early_minutes ?? 0))
        : "",
    notes: shift.notes ?? "",
  };
}

function parseWholeMinutes(input: string): { value: number | null; error: string | null } {
  const trimmed = input.trim();
  if (trimmed.length === 0) return { value: 0, error: null };
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: "Enter whole minutes between 0 and 1440." };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 1440) {
    return { value: null, error: "Enter whole minutes between 0 and 1440." };
  }
  return { value, error: null };
}

export function validateShiftDraft(
  draft: ShiftDraftInput,
  jobs: JobLike[],
): WorkDraftResult<ShiftPayload> {
  const job = jobs.find((candidate) => candidate.id === draft.jobId);
  if (!job) return { ok: false, error: "Choose a job for this shift." };

  const dateResult = parseIsoDateInput(draft.workDate);
  if (dateResult.error !== null || dateResult.value === null) {
    return { ok: false, error: dateResult.error ?? "Enter a date as YYYY-MM-DD." };
  }

  const hoursResult = parseDecimalInput(draft.hours, "Hours worked");
  if (hoursResult.error !== null || hoursResult.value === null) {
    return { ok: false, error: hoursResult.error ?? "Enter the hours worked." };
  }
  if (hoursResult.value <= 0 || hoursResult.value > 24) {
    return { ok: false, error: "Hours worked must be more than 0 and at most 24." };
  }

  const breakResult = parseWholeMinutes(draft.breakMinutes);
  if (breakResult.error !== null || breakResult.value === null) {
    return { ok: false, error: breakResult.error ?? "Enter break minutes between 0 and 1440." };
  }

  let leftEarlyMinutes = 0;
  if (draft.leftEarly) {
    const earlyResult = parseWholeMinutes(draft.leftEarlyMinutes);
    if (earlyResult.error !== null || earlyResult.value === null) {
      return {
        ok: false,
        error: earlyResult.error ?? "Enter early-leave minutes between 0 and 1440.",
      };
    }
    leftEarlyMinutes = earlyResult.value;
  }

  const paidHours = getShiftPaidHours({
    hours_worked: hoursResult.value,
    break_minutes: breakResult.value,
    left_early: draft.leftEarly,
    left_early_minutes: leftEarlyMinutes,
  });
  if (paidHours <= 0) {
    return {
      ok: false,
      error: "Unpaid break and early-leave minutes leave no paid time on this shift.",
    };
  }

  return {
    ok: true,
    payload: {
      job_id: job.id,
      work_date: dateResult.value,
      hours_worked: hoursResult.value,
      break_minutes: breakResult.value,
      left_early: draft.leftEarly,
      left_early_minutes: leftEarlyMinutes,
      notes: trimmedOrNull(draft.notes),
    },
  };
}

/** Human-readable rate for a job, e.g. "$22.00/hr", "$54,000.00/yr", "$120.00/shift". */
export function formatJobRate(job: Pick<JobLike, "pay_type" | "pay_rate">): string {
  if (job.pay_type === "salary") return `${formatCAD(job.pay_rate)}/yr`;
  if (job.pay_type === "per_shift") return `${formatCAD(job.pay_rate)}/shift`;
  return `${formatCAD(job.pay_rate)}/hr`;
}

/** Field label for the job's rate (matches the Job form wording). */
export function getJobRateFieldLabel(payType: WorkPayType): string {
  if (payType === "salary") return "Annual salary";
  if (payType === "per_shift") return "Rate per shift";
  return "Hourly rate";
}

export interface JobDetailLike extends JobLike {
  location?: string | null;
  schedule_notes?: string | null;
  schedule_entries?: JobScheduleEntry[] | null;
  schedule_date?: IsoDate | null;
}

export interface JobDetailRow {
  label: string;
  value: string;
}

/**
 * Detail rows for the Work job detail sheet (v1.5.2): pay type, rate, pay
 * schedule, next payday, address, shift schedule, tax, and deductions - the
 * information removed from the tight collapsed job card.
 */
export function buildJobDetailRows(job: JobDetailLike, todayIso: IsoDate): JobDetailRow[] {
  const rows: JobDetailRow[] = [];
  rows.push({ label: "Pay type", value: getPayTypeLabel(job.pay_type) });
  rows.push({ label: getJobRateFieldLabel(job.pay_type), value: formatJobRate(job) });
  rows.push({ label: "Pay schedule", value: getPayFrequencyLabel(job.pay_frequency) });

  const payday = job.next_payday ? getNextPayday(job, todayIso) : null;
  rows.push({
    label: "Next payday",
    value: !payday
      ? "Not set"
      : job.is_active
        ? `${formatShortDate(payday, todayIso)} (${getPaydayCountdownLabel(payday, todayIso)})`
        : formatShortDate(payday, todayIso),
  });

  rows.push({ label: "Address", value: job.location?.trim() || "Not set" });
  rows.push({ label: "Shift schedule", value: job.schedule_notes?.trim() || "Not set" });
  const scheduleEntries = parseScheduleEntries(job.schedule_entries ?? []);
  if (scheduleEntries.length > 0) {
    const upcoming = getUpcomingScheduleEntries(scheduleEntries, todayIso);
    const shown = (upcoming.length > 0 ? upcoming : scheduleEntries).slice(0, 3);
    const more = scheduleEntries.length - shown.length;
    rows.push({
      label: "Scheduled dates",
      value: `${shown.map((entry) => formatScheduleEntryLabel(entry, todayIso)).join(" · ")}${more > 0 ? ` · +${more} more` : ""}`,
    });
  }
  if (job.schedule_date) {
    rows.push({ label: "Next scheduled", value: formatShortDate(job.schedule_date, todayIso) });
  }

  rows.push({ label: "Income tax", value: `${formatPercentValue(job.income_tax_pct)}%` });
  rows.push({
    label: "Deductions",
    value: `${formatPercentValue(job.deductions_pct)}% + ${formatCAD(job.deductions_fixed)} fixed/mo`,
  });
  rows.push({ label: "Job type", value: getJobTypeLabel(job.job_type) });
  rows.push({ label: "Status", value: job.is_active ? "Active" : "Archived" });
  return rows;
}

// ------------------------------------------------------------------
// Pay cycles (v1.9.0, Batch 3): the period closed by a job's payday
// ------------------------------------------------------------------

export interface PayCycleJobInput {
  pay_frequency: WorkPayFrequency;
  next_payday: IsoDate | null;
}

export interface PayCycle {
  startIso: IsoDate;
  endIso: IsoDate;
  /** Payday that closes the cycle (null when derived from today's calendar). */
  paydayIso: IsoDate | null;
  /** Inclusive length in days. */
  days: number;
  /** e.g. "Nov 30 – Dec 13". */
  label: string;
}

const PAY_CYCLE_MONTHS = [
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
];

function formatCycleDay(iso: IsoDate): string {
  const { month, day } = parseIsoDateParts(iso);
  return `${PAY_CYCLE_MONTHS[month - 1]} ${day}`;
}

export function formatPayCycleRangeLabel(startIso: IsoDate, endIso: IsoDate): string {
  const startYear = startIso.slice(0, 4);
  const endYear = endIso.slice(0, 4);
  if (startYear === endYear) return `${formatCycleDay(startIso)} – ${formatCycleDay(endIso)}`;
  return `${formatCycleDay(startIso)}, ${startYear} – ${formatCycleDay(endIso)}, ${endYear}`;
}

function buildCycle(startIso: IsoDate, endIso: IsoDate, paydayIso: IsoDate | null): PayCycle {
  return {
    startIso,
    endIso,
    paydayIso,
    days: diffDaysIso(startIso, endIso) + 1,
    label: formatPayCycleRangeLabel(startIso, endIso),
  };
}

/**
 * The pay cycle containing `todayIso` for a job. Anchored jobs use the payday
 * that closes the cycle (`next_payday` + `pay_frequency`): weekly = 7 days,
 * biweekly = 14 days, semi-monthly = the 1st–15th or 16th–end, monthly =
 * (previous payday + 1) → payday. Jobs without a payday anchor fall back to
 * the calendar period containing today.
 */
export function getPayCycleForJob(job: PayCycleJobInput, todayIso: IsoDate): PayCycle {
  const frequency = job.pay_frequency;
  const payday = getNextPayday(job, todayIso);
  if (payday) {
    if (frequency === "weekly") return buildCycle(addDaysToIso(payday, -6), payday, payday);
    if (frequency === "biweekly") return buildCycle(addDaysToIso(payday, -13), payday, payday);
    if (frequency === "monthly") {
      return buildCycle(addDaysToIso(addMonthsClamped(payday, -1), 1), payday, payday);
    }
    const { year, month, day } = parseIsoDateParts(payday);
    if (day >= 16) return buildCycle(makeIsoDate(year, month, 2), payday, payday);
    const prevTotal = year * 12 + (month - 1) - 1;
    const prevYear = Math.floor(prevTotal / 12);
    const prevMonth = (((prevTotal % 12) + 12) % 12) + 1;
    return buildCycle(makeIsoDate(prevYear, prevMonth, 17), payday, payday);
  }

  if (frequency === "monthly") {
    const monthKey = getMonthKeyFromIso(todayIso);
    const parts = monthKey.split("-");
    const year = Number(parts[0] ?? "0");
    const month = Number(parts[1] ?? "1");
    return buildCycle(`${monthKey}-01`, makeIsoDate(year, month, daysInMonth(year, month)), null);
  }
  if (frequency === "semi_monthly") {
    const { year, month, day } = parseIsoDateParts(todayIso);
    if (day <= 15) return buildCycle(makeIsoDate(year, month, 1), makeIsoDate(year, month, 15), null);
    return buildCycle(
      makeIsoDate(year, month, 16),
      makeIsoDate(year, month, daysInMonth(year, month)),
      null,
    );
  }
  if (frequency === "weekly") return buildCycle(addDaysToIso(todayIso, -6), todayIso, null);
  return buildCycle(addDaysToIso(todayIso, -13), todayIso, null);
}

/**
 * Neighbour cycle: delta -1 = previous, +1 = next (repeatable). Anchored jobs
 * step payday to payday; jobs without an anchor step the fallback window.
 */
export function shiftPayCycle(job: PayCycleJobInput, cycle: PayCycle, delta: number): PayCycle {
  if (delta === 0) return cycle;
  const count = Math.abs(delta);
  const direction = delta > 0 ? 1 : -1;

  if (cycle.paydayIso) {
    // Anchored cycles: step the payday itself. `getNextPayday` only advances
    // forward from `next_payday`, so walking back must move the anchor.
    let payday: IsoDate = cycle.paydayIso;
    for (let i = 0; i < count; i++) {
      const nextPayday =
        direction > 0
          ? stepNextPayday(payday, job.pay_frequency)
          : stepPreviousPayday(payday, job.pay_frequency);
      if (!nextPayday) break;
      payday = nextPayday;
    }
    return getPayCycleForJob({ ...job, next_payday: payday }, payday);
  }

  // Jobs without an anchor: step the fallback calendar window.
  let next = cycle;
  for (let i = 0; i < count; i++) {
    const reference =
      direction > 0 ? addDaysToIso(next.endIso, 1) : addDaysToIso(next.startIso, -1);
    next = getPayCycleForJob(job, reference);
  }
  return next;
}

/** True when todayIso falls inside the cycle. */
export function isPayCycleCurrent(
  cycle: Pick<PayCycle, "startIso" | "endIso">,
  todayIso: IsoDate,
): boolean {
  return todayIso >= cycle.startIso && todayIso <= cycle.endIso;
}

/** Shifts for one job inside a pay cycle (oldest first) + paid hours / count. */
export function selectShiftsInPayCycle<T extends ShiftLike>(
  shifts: T[],
  jobId: string,
  cycle: Pick<PayCycle, "startIso" | "endIso">,
): { shifts: T[]; hours: number; shiftCount: number } {
  const matched = shifts
    .filter(
      (shift) =>
        shift.job_id === jobId &&
        shift.work_date >= cycle.startIso &&
        shift.work_date <= cycle.endIso,
    )
    .sort((a, b) => {
      if (a.work_date !== b.work_date) return a.work_date < b.work_date ? -1 : 1;
      return (a.created_at ?? "").localeCompare(b.created_at ?? "");
    });
  const hours =
    Math.round(matched.reduce((sum, shift) => sum + getShiftPaidHours(shift), 0) * 100) / 100;
  return { shifts: matched, hours, shiftCount: matched.length };
}

export interface PayCycleSummary {
  cycle: PayCycle;
  jobId: string;
  hours: number;
  shiftCount: number;
  gross: number;
  incomeTax: number;
  deductionsPct: number;
  deductionsFixed: number;
  totalDeductions: number;
  net: number;
}

/** Pay periods per year for a frequency (salary + fixed deductions scale by it). */
export function getPayPeriodsPerYear(frequency: WorkPayFrequency): number {
  if (frequency === "weekly") return 52;
  if (frequency === "biweekly") return 26;
  if (frequency === "semi_monthly") return 24;
  return 12;
}

/** Gross → net for one pay cycle of one job (partial cycles allowed). */
export function summarizePayCycle(
  job: JobLike,
  shifts: ShiftLike[],
  cycle: PayCycle,
): PayCycleSummary {
  const { shifts: selected, hours, shiftCount } = selectShiftsInPayCycle(shifts, job.id, cycle);
  const rateCents = toCents(job.pay_rate);
  const periodsPerYear = getPayPeriodsPerYear(job.pay_frequency);

  let grossCents: number;
  if (job.pay_type === "salary") {
    grossCents = Math.round(rateCents / periodsPerYear);
  } else if (job.pay_type === "per_shift") {
    grossCents = shiftCount * rateCents;
  } else {
    grossCents = Math.round(
      selected.reduce((sum, shift) => sum + getShiftPaidHours(shift) * rateCents, 0),
    );
  }

  const incomeTaxCents = Math.round((grossCents * clampPct(job.income_tax_pct)) / 100);
  const deductionsPctCents = Math.round((grossCents * clampPct(job.deductions_pct)) / 100);
  // Fixed deductions are monthly amounts; scale them to the pay period.
  const deductionsFixedCents = toCents((Math.max(0, job.deductions_fixed) * 12) / periodsPerYear);
  const totalDeductionsCents = incomeTaxCents + deductionsPctCents + deductionsFixedCents;
  const netCents = Math.max(0, grossCents - totalDeductionsCents);

  return {
    cycle,
    jobId: job.id,
    hours,
    shiftCount,
    gross: fromCents(grossCents),
    incomeTax: fromCents(incomeTaxCents),
    deductionsPct: fromCents(deductionsPctCents),
    deductionsFixed: fromCents(deductionsFixedCents),
    totalDeductions: fromCents(totalDeductionsCents),
    net: fromCents(netCents),
  };
}
