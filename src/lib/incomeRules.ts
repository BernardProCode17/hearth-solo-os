import { getMonthKeyFromIso, shiftMonthKey, toCents, fromCents } from "@/lib/budgetRules";
import { parseCurrencyInput, parseIsoDateInput } from "@/lib/quickCreateRules";
import type { IsoDate, IsoTimestamp, OtherIncomeCategory } from "@/types/contracts";

/**
 * Pure other / jobless income rules (v1.9.0, Batch 3, migration 022): category
 * chips, draft validation, monthly totals, and recent-entry selection. Zero
 * runtime side effects so the logic can be executed directly with Node.
 */

export const OTHER_INCOME_CATEGORY_OPTIONS: { value: OtherIncomeCategory; label: string }[] = [
  { value: "benefits", label: "Benefits" },
  { value: "freelance", label: "Freelance / gig" },
  { value: "rental", label: "Rental" },
  { value: "investment", label: "Investment" },
  { value: "gift", label: "Gift" },
  { value: "refund", label: "Refund" },
  { value: "other", label: "Other" },
];

export function getOtherIncomeCategoryLabel(category: string | null | undefined): string {
  return (
    OTHER_INCOME_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? "Other"
  );
}

export interface IncomeEntryLike {
  id: string;
  label: string;
  category: OtherIncomeCategory;
  amount: number;
  received_on: IsoDate;
  notes?: string | null;
  created_at?: IsoTimestamp;
}

/** Entries received in one month (YYYY-MM), newest first. */
export function getIncomeEntriesForMonth<T extends IncomeEntryLike>(
  entries: T[],
  monthKey: string,
): T[] {
  return entries
    .filter((entry) => getMonthKeyFromIso(entry.received_on) === monthKey)
    .sort((a, b) => {
      if (a.received_on !== b.received_on) return a.received_on < b.received_on ? 1 : -1;
      return (b.created_at ?? "").localeCompare(a.created_at ?? "");
    });
}

/** Total of income entries in integer cents. */
export function sumIncomeEntries(
  entries: Array<Pick<IncomeEntryLike, "amount">>,
): number {
  let cents = 0;
  for (const entry of entries) cents += toCents(entry.amount);
  return fromCents(cents);
}

export interface IncomeCategoryTotal {
  category: OtherIncomeCategory;
  label: string;
  total: number;
  count: number;
}

export interface IncomeSummary {
  currentMonthKey: string;
  lastMonthKey: string;
  thisMonthTotal: number;
  lastMonthTotal: number;
  thisMonthCount: number;
  lastMonthCount: number;
  thisMonthByCategory: IncomeCategoryTotal[];
}

/** Month totals + per-category breakdown for the Work screen income section. */
export function buildIncomeSummary(input: {
  incomeEntries: IncomeEntryLike[];
  todayIso: IsoDate;
}): IncomeSummary {
  const currentMonthKey = getMonthKeyFromIso(input.todayIso);
  const lastMonthKey = shiftMonthKey(currentMonthKey, -1);
  const thisMonth = getIncomeEntriesForMonth(input.incomeEntries, currentMonthKey);
  const lastMonth = getIncomeEntriesForMonth(input.incomeEntries, lastMonthKey);

  const byCategory = new Map<OtherIncomeCategory, { cents: number; count: number }>();
  for (const entry of thisMonth) {
    const bucket = byCategory.get(entry.category) ?? { cents: 0, count: 0 };
    bucket.cents += toCents(entry.amount);
    bucket.count += 1;
    byCategory.set(entry.category, bucket);
  }
  const thisMonthByCategory: IncomeCategoryTotal[] = Array.from(byCategory.entries())
    .map(([category, bucket]) => ({
      category,
      label: getOtherIncomeCategoryLabel(category),
      total: fromCents(bucket.cents),
      count: bucket.count,
    }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

  return {
    currentMonthKey,
    lastMonthKey,
    thisMonthTotal: sumIncomeEntries(thisMonth),
    lastMonthTotal: sumIncomeEntries(lastMonth),
    thisMonthCount: thisMonth.length,
    lastMonthCount: lastMonth.length,
    thisMonthByCategory,
  };
}

/** Recent income entries (received_on desc, created_at desc), capped at `limit`. */
export function selectRecentIncomeEntries<T extends IncomeEntryLike>(
  entries: T[],
  limit = 12,
): T[] {
  return [...entries]
    .sort((a, b) => {
      if (a.received_on !== b.received_on) return a.received_on < b.received_on ? 1 : -1;
      const aCreated = a.created_at ?? "";
      const bCreated = b.created_at ?? "";
      if (aCreated !== bCreated) return aCreated < bCreated ? 1 : -1;
      return a.id.localeCompare(b.id);
    })
    .slice(0, Math.max(0, limit));
}

export interface IncomeDraftInput {
  label: string;
  category: OtherIncomeCategory;
  amount: string;
  receivedOn: string;
  notes: string;
}

export interface IncomePayload {
  label: string;
  category: OtherIncomeCategory;
  amount: number;
  received_on: IsoDate;
  notes: string | null;
}

export type IncomeDraftResult =
  | { ok: true; payload: IncomePayload }
  | { ok: false; error: string };

export function buildNewIncomeDraft(
  todayIso: IsoDate,
  category: OtherIncomeCategory = "benefits",
): IncomeDraftInput {
  return { label: "", category, amount: "", receivedOn: todayIso, notes: "" };
}

export function buildIncomeDraft(
  entry: IncomeEntryLike | null,
  todayIso: IsoDate,
): IncomeDraftInput {
  if (!entry) return buildNewIncomeDraft(todayIso);
  return {
    label: entry.label,
    category: entry.category,
    amount: String(entry.amount),
    receivedOn: entry.received_on,
    notes: entry.notes ?? "",
  };
}

export function validateIncomeDraft(draft: IncomeDraftInput): IncomeDraftResult {
  const label = draft.label.trim();
  if (label.length === 0) return { ok: false, error: "Enter a name for this income." };
  if (!OTHER_INCOME_CATEGORY_OPTIONS.some((option) => option.value === draft.category)) {
    return { ok: false, error: "Choose an income category." };
  }

  const amountResult = parseCurrencyInput(draft.amount);
  if (amountResult.error !== null || amountResult.value === null) {
    const message =
      amountResult.error === "Enter an amount."
        ? "Enter an amount greater than 0."
        : (amountResult.error ?? "Enter an amount greater than 0.");
    return { ok: false, error: message };
  }
  if (amountResult.value <= 0) return { ok: false, error: "Enter an amount greater than 0." };

  const dateResult = parseIsoDateInput(draft.receivedOn);
  if (dateResult.error !== null || dateResult.value === null) {
    return { ok: false, error: dateResult.error ?? "Enter a date as YYYY-MM-DD." };
  }

  const notes = draft.notes.trim();
  return {
    ok: true,
    payload: {
      label,
      category: draft.category,
      amount: Math.round(amountResult.value * 100) / 100,
      received_on: dateResult.value,
      notes: notes.length > 0 ? notes : null,
    },
  };
}
