import type {
  BillRecurrence,
  IsoDate,
  IsoTimestamp,
} from "@/types/contracts";

/**
 * Pure budget rules for Budget (#9), Today's "Next upcoming bill" slot, and
 * bill-dot paid state. Zero runtime dependencies (type-only imports) so the
 * logic can be executed directly with Node for verification.
 */

export interface BillLike {
  id: string;
  name: string;
  amount: number;
  due_day: number | null;
  category: string | null;
  recurrence: BillRecurrence;
  is_paid: boolean;
  last_paid_at: IsoTimestamp | null;
}

export interface ExpenseLike {
  id: string;
  bill_id: string | null;
  title: string;
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  created_at?: IsoTimestamp;
  /** `planned` | `purchased` (v1.8.0, migration 020); missing = purchased. */
  status?: string | null;
}

/** True for a planned (not-yet-paid) expense — excluded from actual spend. */
export function isPlannedExpense(expense: { status?: string | null }): boolean {
  return (expense.status ?? "").trim().toLowerCase() === "planned";
}

/** Planned (not-yet-paid) expenses total in cents, rounded to CAD. */
export function getPlannedExpensesTotal(expenses: Array<Pick<ExpenseLike, "amount" | "status">>): number {
  let cents = 0;
  for (const expense of expenses) {
    if (!isPlannedExpense(expense)) continue;
    cents += toCents(expense.amount);
  }
  return fromCents(cents);
}

export interface BudgetMonthSummary {
  monthKey: string;
  income: number;
  spent: number;
  remaining: number;
}

export interface UpcomingBillOccurrence<T extends BillLike = BillLike> {
  bill: T;
  dueDate: IsoDate | null;
}

export interface BillPaymentExpensePayload {
  bill_id: string;
  title: string;
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  note: null;
}

interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

interface MonthParts {
  year: number;
  month: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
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

/** Format a Date using its local calendar day as `YYYY-MM-DD`. */
export function toLocalIsoDate(date: Date): IsoDate {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getLocalTodayIso(now: Date = new Date()): IsoDate {
  return toLocalIsoDate(now);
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

/** Convert a CAD amount to integer cents (rounds to the nearest cent). */
export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function roundCurrency(amount: number): number {
  return fromCents(toCents(amount));
}

function clampDayInMonth(year: number, month: number, dueDay: number): IsoDate {
  const day = Math.min(dueDay, daysInMonth(year, month));
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Next occurrence (>= today) of a bill due on `dueDay` each month, clamped to
 * the month's length (due 31 → Feb 28/29). Returns null when `dueDay` is null
 * or outside 1..31.
 */
export function getNextBillOccurrenceDate(
  dueDay: number | null,
  todayIso: IsoDate,
): IsoDate | null {
  if (dueDay === null || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    return null;
  }

  const todayParts = parseIsoDateParts(todayIso);
  const currentCandidate = clampDayInMonth(todayParts.year, todayParts.month, dueDay);
  if (currentCandidate >= todayIso) return currentCandidate;

  const nextMonthKey = shiftMonthKey(getMonthKeyFromIso(todayIso), 1);
  const nextParts = parseMonthKey(nextMonthKey);
  return clampDayInMonth(nextParts.year, nextParts.month, dueDay);
}

function compareOccurrences<T extends BillLike>(
  a: UpcomingBillOccurrence<T>,
  b: UpcomingBillOccurrence<T>,
): number {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  const nameComparison = a.bill.name.localeCompare(b.bill.name, "en", { sensitivity: "base" });
  if (nameComparison !== 0) return nameComparison;
  return a.bill.id.localeCompare(b.bill.id);
}

/** All bills with their next due occurrence, sorted chronologically (undated last). */
export function selectBudgetBills<T extends BillLike>(
  bills: T[],
  todayIso: IsoDate,
): UpcomingBillOccurrence<T>[] {
  return bills
    .map((bill) => ({ bill, dueDate: getNextBillOccurrenceDate(bill.due_day, todayIso) }))
    .sort(compareOccurrences);
}

/** Earliest unpaid bill with a due day; null when nothing is upcoming. */
export function selectNextUpcomingBill<T extends BillLike>(
  bills: T[],
  todayIso: IsoDate,
): UpcomingBillOccurrence<T> | null {
  const unpaid: Array<UpcomingBillOccurrence<T> & { dueDate: IsoDate }> = [];

  for (const bill of bills) {
    if (bill.is_paid) continue;
    const dueDate = getNextBillOccurrenceDate(bill.due_day, todayIso);
    if (!dueDate) continue;
    unpaid.push({ bill, dueDate });
  }

  unpaid.sort(compareOccurrences);
  return unpaid[0] ?? null;
}

export function isExpenseInMonth(
  expense: Pick<ExpenseLike, "spent_on">,
  monthKey: string,
): boolean {
  return getMonthKeyFromIso(expense.spent_on) === monthKey;
}

/**
 * Monthly summary: Income (CAD setting) − Spent (sum of this month's
 * PURCHASED expenses, including bill payments logged on Mark Paid), computed in
 * integer cents. Planned expenses (v1.8.0) are not spent yet, so they are
 * skipped here and counted in Fund → Planned Spend instead.
 */
export function calculateBudgetSummary(
  income: number,
  expenses: ExpenseLike[],
  monthKey: string,
): BudgetMonthSummary {
  let spentCents = 0;
  for (const expense of expenses) {
    if (isPlannedExpense(expense)) continue;
    if (!isExpenseInMonth(expense, monthKey)) continue;
    spentCents += toCents(expense.amount);
  }

  const incomeCents = toCents(income);
  return {
    monthKey,
    income: fromCents(incomeCents),
    spent: fromCents(spentCents),
    remaining: fromCents(incomeCents - spentCents),
  };
}

function sortExpensesDesc<T extends ExpenseLike>(expenses: T[]): T[] {
  return [...expenses].sort((a, b) => {
    if (a.spent_on !== b.spent_on) return a.spent_on < b.spent_on ? 1 : -1;
    const aCreated = a.created_at ?? "";
    const bCreated = b.created_at ?? "";
    if (aCreated !== bCreated) return aCreated < bCreated ? 1 : -1;
    return a.id.localeCompare(b.id);
  });
}

export function selectMonthExpenses<T extends ExpenseLike>(
  expenses: T[],
  monthKey: string,
): T[] {
  return sortExpensesDesc(
    expenses.filter((expense) => !isPlannedExpense(expense) && isExpenseInMonth(expense, monthKey)),
  );
}

/** Latest expenses first (spent_on desc, created_at desc, id); capped at `limit`. */
export function selectRecentExpenses<T extends ExpenseLike>(expenses: T[], limit = 5): T[] {
  return sortExpensesDesc(expenses).slice(0, Math.max(0, limit));
}

/** Expense row payload created when a bill is marked paid. */
export function buildBillPaymentExpense(
  bill: BillLike,
  now: Date = new Date(),
): BillPaymentExpensePayload {
  return {
    bill_id: bill.id,
    title: bill.name,
    amount: roundCurrency(bill.amount),
    category: bill.category,
    spent_on: getLocalTodayIso(now),
    note: null,
  };
}

/** Normalize unknown thrown values into a user-facing budget message. */
export function getBudgetErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while updating your budget. Please try again.";
}
