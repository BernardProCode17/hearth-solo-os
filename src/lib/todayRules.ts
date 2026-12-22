import { selectNextUpcomingBill, type BillLike } from "@/lib/budgetRules";
import { countLowStock, type SupplyStatusInput } from "@/lib/supplyRules";
import {
  getDueDateLabel,
  isTaskOverdue,
  selectTodayTasks,
  type TaskLike,
} from "@/lib/taskRules";
import type { IsoDate } from "@/types/contracts";

/**
 * Pure Today (#2) glance rules: time-of-day greeting plus a compact summary of
 * open items (overdue/due tasks, done today, next bill, low supplies). Builds
 * on the other pure rule modules only — no runtime dependencies.
 */

export type TodayGreeting = "Good morning" | "Good afternoon" | "Good evening";

export type TodayGlanceTone = "neutral" | "primary" | "success" | "warning" | "error";

export interface TodayGlanceItem {
  key: string;
  label: string;
  tone: TodayGlanceTone;
}

export interface TodayGlanceInput {
  tasks: TaskLike[];
  bills: BillLike[];
  consumables: SupplyStatusInput[];
  todayIso: IsoDate;
}

/** Hour-based greeting: before 12:00 morning, 12:00–16:59 afternoon, else evening. */
export function getTimeOfDayGreeting(now: Date = new Date()): TodayGreeting {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * First display name for greetings: the first whitespace-delimited token of
 * the profile name, or null when no name is set yet.
 */
export function getDisplayName(fullName: string | null | undefined): string | null {
  const trimmed = (fullName ?? "").trim();
  if (trimmed.length === 0) return null;
  const first = trimmed.split(/\s+/)[0];
  return first && first.length > 0 ? first : null;
}

/** "Good morning, Alex" when the profile has a name; otherwise the plain greeting. */
export function getGreetingWithName(
  greeting: TodayGreeting,
  fullName: string | null | undefined,
): string {
  const name = getDisplayName(fullName);
  return name ? `${greeting}, ${name}` : greeting;
}

/**
 * Greeting name (v1.6.0): the onboarding `preferred_name` when set, else the
 * first token of `full_name`. Returns null when neither is present. Keeps
 * greetings from ever clobbering the full name used on emails and PDF exports.
 */
export function getGreetingName(
  profile:
    | { preferred_name?: string | null; full_name?: string | null }
    | null
    | undefined,
): string | null {
  return getDisplayName(profile?.preferred_name) ?? getDisplayName(profile?.full_name);
}

/**
 * Compact glance chips for Today: overdue → due today → done today → next bill
 * → low supplies. Zero-count chips are skipped; when nothing is open a single
 * calm "All clear for today" chip is returned.
 */
export function buildTodayGlance(input: TodayGlanceInput): TodayGlanceItem[] {
  const { active, completedToday } = selectTodayTasks(input.tasks, input.todayIso, "all");
  const overdue = active.filter((task) => isTaskOverdue(task, input.todayIso)).length;
  const dueToday = active.length - overdue;
  const nextBill = selectNextUpcomingBill(input.bills, input.todayIso);
  const lowSupplies = countLowStock(input.consumables);

  const items: TodayGlanceItem[] = [];

  if (overdue > 0) {
    items.push({ key: "overdue", label: `${overdue} overdue`, tone: "error" });
  }
  if (dueToday > 0) {
    items.push({
      key: "due-today",
      label: `${dueToday} due today`,
      tone: "primary",
    });
  }
  if (completedToday.length > 0) {
    items.push({
      key: "done-today",
      label: `${completedToday.length} done today`,
      tone: "success",
    });
  }
  if (nextBill?.dueDate) {
    items.push({
      key: "next-bill",
      label: `Next bill: ${nextBill.bill.name} · ${getDueDateLabel(nextBill.dueDate, input.todayIso)}`,
      tone: "neutral",
    });
  }
  if (lowSupplies > 0) {
    items.push({
      key: "supplies-low",
      label: `${lowSupplies} ${lowSupplies === 1 ? "supply" : "supplies"} low`,
      tone: "warning",
    });
  }

  if (items.length === 0) {
    items.push({ key: "all-clear", label: "All clear for today", tone: "success" });
  }

  return items;
}
