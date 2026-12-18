import type { EnergyLevel, IsoDate, IsoTimestamp, TaskRecurrence } from "@/types/contracts";

/**
 * Pure task rules for the Tasks Engine (Today #2 / Plan #7).
 * No runtime dependencies (type-only imports) so the logic can be run directly
 * for verification with Node.
 */

export type EnergyFilter = "all" | EnergyLevel;
export type PlanSegment = "today" | "upcoming" | "recurring";

/** Minimum task shape needed by selectors, labels, and transitions. */
export interface TaskLike {
  id: string;
  title: string;
  energy_level: EnergyLevel;
  recurrence: TaskRecurrence;
  due_date: IsoDate | null;
  completed: boolean;
  completed_at: IsoTimestamp | null;
}

export interface TodayTaskGroups<T extends TaskLike = TaskLike> {
  active: T[];
  completedToday: T[];
}

export interface CompletionTransition {
  log: {
    completed_at: IsoTimestamp;
    energy_level: EnergyLevel;
    note: null;
  } | null;
  taskUpdate: {
    completed: boolean;
    completed_at: IsoTimestamp | null;
    due_date?: IsoDate | null;
  };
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

const WEEKDAYS_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  none: "",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function parseIsoDateParts(iso: IsoDate): DateParts {
  const [yearPart, monthPart, dayPart] = iso.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return { year, month, day };
}

/** Format a Date using its local calendar day as `YYYY-MM-DD`. */
export function toLocalIsoDate(date: Date): IsoDate {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getLocalTodayIso(now: Date = new Date()): IsoDate {
  return toLocalIsoDate(now);
}

export function addDaysIso(dateIso: IsoDate, days: number): IsoDate {
  const { year, month, day } = parseIsoDateParts(dateIso);
  return toLocalIsoDate(new Date(year, month - 1, day + days));
}

/** Add calendar months, clamping the day to the target month's length (Jan 31 → Feb 28/29). */
export function addMonthsIso(dateIso: IsoDate, months: number): IsoDate {
  const { year, month, day } = parseIsoDateParts(dateIso);
  const targetMonthIndex = month - 1 + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return toLocalIsoDate(new Date(targetYear, targetMonth, clampedDay));
}

/** Local calendar date of a `timestamptz` completion timestamp, or null when absent/invalid. */
export function getCompletedLocalDate(completedAt: IsoTimestamp | null): IsoDate | null {
  if (!completedAt) return null;
  const parsed = new Date(completedAt);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalIsoDate(parsed);
}

/**
 * Next due date for a recurring task after completing an occurrence.
 * Daily advances 1 day, weekly 7 days, monthly 1 calendar month. The base is
 * the later of the current due date and today, so an overdue task advances
 * into the future rather than deeper into the past. `none` is unchanged.
 */
export function advanceDueDate(
  dueDate: IsoDate | null,
  recurrence: TaskRecurrence,
  todayIso: IsoDate,
): IsoDate | null {
  if (recurrence === "none") return dueDate;

  const base = dueDate && dueDate > todayIso ? dueDate : todayIso;

  if (recurrence === "daily") return addDaysIso(base, 1);
  if (recurrence === "weekly") return addDaysIso(base, 7);
  return addMonthsIso(base, 1);
}

/**
 * Decide what completing/un-completing a task does:
 * - completed → un-complete (no log)
 * - incomplete non-recurring → log + mark completed
 * - incomplete recurring → log + advance due date, stay incomplete for the next cycle
 */
export function getCompletionTransition(
  task: TaskLike,
  now: Date = new Date(),
): CompletionTransition {
  const nowIso = now.toISOString();

  if (task.completed) {
    return {
      log: null,
      taskUpdate: { completed: false, completed_at: null },
    };
  }

  const log = {
    completed_at: nowIso,
    energy_level: task.energy_level,
    note: null,
  } as const;

  if (task.recurrence === "none") {
    return {
      log,
      taskUpdate: { completed: true, completed_at: nowIso },
    };
  }

  const todayIso = getLocalTodayIso(now);
  const nextDueDate = advanceDueDate(task.due_date, task.recurrence, todayIso);

  return {
    log,
    taskUpdate: { completed: false, completed_at: null, due_date: nextDueDate },
  };
}

export function matchesEnergyFilter(
  task: Pick<TaskLike, "energy_level">,
  filter: EnergyFilter,
): boolean {
  return filter === "all" || task.energy_level === filter;
}

export function isTaskOverdue(
  task: Pick<TaskLike, "due_date" | "completed">,
  todayIso: IsoDate,
): boolean {
  return !task.completed && task.due_date !== null && task.due_date < todayIso;
}

export function getRecurrenceLabel(recurrence: TaskRecurrence): string {
  return RECURRENCE_LABELS[recurrence];
}

/** Short local date label, adding the year when it differs from the reference date. */
export function formatShortDate(iso: IsoDate, referenceIso?: IsoDate): string {
  const { year, month, day } = parseIsoDateParts(iso);
  const monthLabel = MONTHS_SHORT[month - 1] ?? "";
  let label = `${monthLabel} ${day}`;
  if (referenceIso) {
    const referenceYear = parseIsoDateParts(referenceIso).year;
    if (referenceYear !== year) label = `${label}, ${year}`;
  }
  return label;
}

/** Long local date label, e.g. "Thursday, December 18". */
export function formatLongDate(iso: IsoDate): string {
  const { year, month, day } = parseIsoDateParts(iso);
  const weekday = WEEKDAYS_LONG[new Date(year, month - 1, day).getDay()] ?? "";
  const monthLabel = MONTHS_LONG[month - 1] ?? "";
  return `${weekday}, ${monthLabel} ${day}`;
}

/** Human due-date label relative to today. */
export function getDueDateLabel(dueDate: IsoDate | null, todayIso: IsoDate): string {
  if (!dueDate) return "No due date";
  if (dueDate === todayIso) return "Due today";
  if (dueDate === addDaysIso(todayIso, 1)) return "Due tomorrow";
  if (dueDate < todayIso) return `Overdue · ${formatShortDate(dueDate, todayIso)}`;
  return `Due ${formatShortDate(dueDate, todayIso)}`;
}

// ============================================================
// Selectors (energy filter + Plan segments)
// ============================================================

function compareDueDates(a: IsoDate | null, b: IsoDate | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

function compareTasksForPlanning<T extends TaskLike>(a: T, b: T): number {
  const dueComparison = compareDueDates(a.due_date, b.due_date);
  if (dueComparison !== 0) return dueComparison;

  const titleComparison = a.title.localeCompare(b.title, "en", { sensitivity: "base" });
  if (titleComparison !== 0) return titleComparison;

  return a.id.localeCompare(b.id);
}

function sortForPlanning<T extends TaskLike>(tasks: T[]): T[] {
  return [...tasks].sort(compareTasksForPlanning);
}

/**
 * Today = incomplete tasks due today/overdue or without a due date, plus the
 * tasks already completed today (shown in a separate "Done today" group so
 * non-recurring tasks can be un-checked).
 */
export function selectTodayTasks<T extends TaskLike>(
  tasks: T[],
  todayIso: IsoDate,
  filter: EnergyFilter = "all",
): TodayTaskGroups<T> {
  const filtered = tasks.filter((task) => matchesEnergyFilter(task, filter));

  const active = sortForPlanning(
    filtered.filter(
      (task) => !task.completed && (task.due_date === null || task.due_date <= todayIso),
    ),
  );

  const completedToday = sortForPlanning(
    filtered.filter(
      (task) =>
        task.completed && getCompletedLocalDate(task.completed_at) === todayIso,
    ),
  );

  return { active, completedToday };
}

/** Upcoming = incomplete tasks due after today (includes next recurring occurrences). */
export function selectUpcomingTasks<T extends TaskLike>(
  tasks: T[],
  todayIso: IsoDate,
  filter: EnergyFilter = "all",
): T[] {
  return sortForPlanning(
    tasks.filter(
      (task) =>
        matchesEnergyFilter(task, filter) &&
        !task.completed &&
        task.due_date !== null &&
        task.due_date > todayIso,
    ),
  );
}

/** Recurring = every task with a recurrence other than `none`. */
export function selectRecurringTasks<T extends TaskLike>(
  tasks: T[],
  filter: EnergyFilter = "all",
): T[] {
  return sortForPlanning(
    tasks.filter(
      (task) => matchesEnergyFilter(task, filter) && task.recurrence !== "none",
    ),
  );
}

/** Count of items in each Plan segment for the given energy filter. */
export function countPlanSegments(
  tasks: TaskLike[],
  todayIso: IsoDate,
  filter: EnergyFilter = "all",
): Record<PlanSegment, number> {
  const today = selectTodayTasks(tasks, todayIso, filter);
  return {
    today: today.active.length + today.completedToday.length,
    upcoming: selectUpcomingTasks(tasks, todayIso, filter).length,
    recurring: selectRecurringTasks(tasks, filter).length,
  };
}
