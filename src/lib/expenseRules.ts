import {
  daysInMonth,
  fromCents,
  getMonthKeyFromIso,
  isPlannedExpense,
  toCents,
} from "@/lib/budgetRules";
import type { ExpenseStatus, IsoDate } from "@/types/contracts";

/**
 * Pure expense helpers (v1.9.0, Batch 3): predefined expense/bill category
 * presets (+ preserved custom values), status / category / date-range filters
 * for the Budget → ExIn Expenses section, and integer-cent totals.
 * Zero runtime side effects so the logic can be executed directly with Node.
 */

export const EXPENSE_CATEGORY_PRESETS: string[] = [
  "Housing",
  "Utilities",
  "Groceries",
  "Transport",
  "Insurance",
  "Health",
  "Debt & loans",
  "Subscriptions",
  "Dining out",
  "Shopping",
  "Pets",
  "Family",
  "Education",
  "Travel",
  "Gifts & giving",
  "Fees & bank charges",
  "Other",
];

/** Bill categories mirror the expense presets (bills post an expense when paid). */
export const BILL_CATEGORY_PRESETS = EXPENSE_CATEGORY_PRESETS;

/** Chip options: presets plus a saved custom category (kept as a chip). */
export function getExpenseCategoryOptions(
  current?: string | null,
): { value: string; label: string }[] {
  const options = EXPENSE_CATEGORY_PRESETS.map((label) => ({ value: label, label }));
  const trimmed = (current ?? "").trim();
  if (
    trimmed.length > 0 &&
    !EXPENSE_CATEGORY_PRESETS.some((preset) => preset.toLowerCase() === trimmed.toLowerCase())
  ) {
    options.push({ value: trimmed, label: trimmed });
  }
  return options;
}

export function getBillCategoryOptions(
  current?: string | null,
): { value: string; label: string }[] {
  return getExpenseCategoryOptions(current);
}

export type ExpenseStatusFilter = "all" | "planned" | "purchased";
export type ExpenseRangeKey = "all" | "today" | "7d" | "30d" | "month" | "year" | "custom";

export const EXPENSE_STATUS_FILTER_OPTIONS: { value: ExpenseStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "planned", label: "Planned" },
  { value: "purchased", label: "Purchased" },
];

export const EXPENSE_RANGE_OPTIONS: { value: ExpenseRangeKey; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "month", label: "This month" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom" },
];

export interface ExpenseFilterState {
  status: ExpenseStatusFilter;
  /** "all", "uncategorised", or a category label (case-insensitive match). */
  category: string;
  range: ExpenseRangeKey;
  /** Custom range bounds (ISO dates); blank = open ended. */
  from: string;
  to: string;
}

export const DEFAULT_EXPENSE_FILTER: ExpenseFilterState = {
  status: "all",
  category: "all",
  range: "all",
  from: "",
  to: "",
};

export function isExpenseFilterActive(filter: ExpenseFilterState): boolean {
  return (
    filter.status !== "all" ||
    filter.category !== "all" ||
    filter.range !== "all" ||
    filter.from.trim().length > 0 ||
    filter.to.trim().length > 0
  );
}

export function countActiveExpenseFilters(filter: ExpenseFilterState): number {
  let count = 0;
  if (filter.status !== "all") count += 1;
  if (filter.category !== "all") count += 1;
  if (filter.range !== "all") count += 1;
  return count;
}


function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function formatIsoDate(date: Date): IsoDate {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}` as IsoDate;
}

/** ISO date ± days (UTC math, DST safe). */
export function addDaysIso(iso: IsoDate, delta: number): IsoDate {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  date.setUTCDate(date.getUTCDate() + delta);
  return formatIsoDate(date);
}

export interface ExpenseDateBounds {
  fromIso: IsoDate | null;
  toIso: IsoDate | null;
}

/** Resolve a range key (+ custom from/to) into inclusive ISO bounds. */
export function getExpenseDateRangeBounds(
  range: ExpenseRangeKey,
  todayIso: IsoDate,
  from = "",
  to = "",
): ExpenseDateBounds {
  switch (range) {
    case "today":
      return { fromIso: todayIso, toIso: todayIso };
    case "7d":
      return { fromIso: addDaysIso(todayIso, -6), toIso: todayIso };
    case "30d":
      return { fromIso: addDaysIso(todayIso, -29), toIso: todayIso };
    case "month": {
      const monthKey = getMonthKeyFromIso(todayIso);
      const parts = monthKey.split("-");
      const year = Number(parts[0] ?? "0");
      const month = Number(parts[1] ?? "1");
      const last = String(daysInMonth(year, month)).padStart(2, "0");
      return { fromIso: `${monthKey}-01` as IsoDate, toIso: `${monthKey}-${last}` as IsoDate };
    }
    case "year": {
      const year = todayIso.slice(0, 4);
      return { fromIso: `${year}-01-01` as IsoDate, toIso: `${year}-12-31` as IsoDate };
    }
    case "custom": {
      const fromIso = parseIsoDate(from) ? (from.trim() as IsoDate) : null;
      const toIso = parseIsoDate(to) ? (to.trim() as IsoDate) : null;
      if (fromIso && toIso && fromIso > toIso) return { fromIso: toIso, toIso: fromIso };
      return { fromIso, toIso };
    }
    default:
      return { fromIso: null, toIso: null };
  }
}

export interface ExpenseFilterTarget {
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  status?: string | null;
  created_at?: string | null;
}

/** Filter (status + category + date range) and sort expenses newest first. */
export function filterExpenses<T extends ExpenseFilterTarget>(
  expenses: T[],
  filter: ExpenseFilterState,
  todayIso: IsoDate,
): T[] {
  const bounds = getExpenseDateRangeBounds(filter.range, todayIso, filter.from, filter.to);
  const category = filter.category.trim().toLowerCase();
  return expenses
    .filter((expense) => {
      if (filter.status === "planned" && !isPlannedExpense(expense)) return false;
      if (filter.status === "purchased" && isPlannedExpense(expense)) return false;
      if (category.length > 0 && category !== "all") {
        const value = (expense.category ?? "").trim().toLowerCase();
        if (category === "uncategorised") {
          if (value.length > 0) return false;
        } else if (value !== category) {
          return false;
        }
      }
      if (bounds.fromIso && expense.spent_on < bounds.fromIso) return false;
      if (bounds.toIso && expense.spent_on > bounds.toIso) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.spent_on !== b.spent_on) return a.spent_on < b.spent_on ? 1 : -1;
      const aCreated = a.created_at ?? "";
      const bCreated = b.created_at ?? "";
      if (aCreated === bCreated) return 0;
      return aCreated < bCreated ? 1 : -1;
    });
}

export interface ExpenseSummary {
  count: number;
  purchasedTotal: number;
  plannedTotal: number;
}

/** Integer-cent totals split between purchased and planned expenses. */
export function summarizeExpenses(
  expenses: Array<Pick<ExpenseFilterTarget, "amount" | "status">>,
): ExpenseSummary {
  let purchasedCents = 0;
  let plannedCents = 0;
  for (const expense of expenses) {
    if (isPlannedExpense(expense)) plannedCents += toCents(expense.amount);
    else purchasedCents += toCents(expense.amount);
  }
  return {
    count: expenses.length,
    purchasedTotal: fromCents(purchasedCents),
    plannedTotal: fromCents(plannedCents),
  };
}

/** Distinct categories in use (case-insensitive), sorted for filter chips. */
export function getExpenseCategoriesInUse(
  expenses: Array<Pick<ExpenseFilterTarget, "category">>,
): string[] {
  const seen = new Map<string, string>();
  for (const expense of expenses) {
    const label = (expense.category ?? "").trim();
    if (label.length === 0) continue;
    const key = label.toLowerCase();
    if (!seen.has(key)) seen.set(key, label);
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

/** Chip options for the History filter: All + Uncategorised + categories in use. */
export function getExpenseCategoryFilterOptions(
  categoriesInUse: string[],
): { value: string; label: string }[] {
  return [
    { value: "all", label: "All" },
    { value: "uncategorised", label: "Uncategorised" },
    ...categoriesInUse.map((label) => ({ value: label.toLowerCase(), label })),
  ];
}

/** Fields needed to prefill the Edit expense modal. */
export interface ExpenseDraftSource {
  title: string;
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  note: string | null;
  status?: string | null;
}

export interface ExpenseEditDraft {
  title: string;
  amount: string;
  category: string;
  date: string;
  note: string;
  status: ExpenseStatus;
}

/** Prefill for the Edit expense modal (new drafts start Planned + today). */
export function buildExpenseEditDraft(
  expense: ExpenseDraftSource | null,
  todayIso: IsoDate,
): ExpenseEditDraft {
  if (!expense) {
    return { title: "", amount: "", category: "", date: todayIso, note: "", status: "planned" };
  }
  return {
    title: expense.title,
    amount: String(expense.amount),
    category: expense.category ?? "",
    date: expense.spent_on,
    note: expense.note ?? "",
    status: isPlannedExpense(expense) ? "planned" : "purchased",
  };
}
