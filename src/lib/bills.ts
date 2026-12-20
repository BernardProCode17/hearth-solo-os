import { buildBillPaymentExpense, getBudgetErrorMessage } from "@/lib/budgetRules";
import { supabase } from "@/lib/supabase";
import type {
  BillRecurrence,
  BudgetBillRow,
  BudgetBillUpdate,
  CurrencyCode,
  ExpenseRow,
} from "@/types/contracts";

/**
 * Budget bills data access: CRUD plus Mark Paid, which atomically flags the
 * bill and logs a linked `expenses` row (`bill_id`) so paid bills count as
 * spent exactly once. Every write is scoped by `user_id` and row-verified.
 */

export interface BillCreateInput {
  name: string;
  amount: number;
  due_day?: number | null;
  category?: string | null;
  recurrence?: BillRecurrence;
  currency?: CurrencyCode;
  notes?: string | null;
}

export type BillUpdateInput = Partial<BillCreateInput>;

export interface MarkBillPaidResult {
  bill: BudgetBillRow;
  expense: ExpenseRow | null;
}

function normalizeBillName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error("Bill name is required.");
  }
  return trimmed;
}

function validateAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Amount must be a number of 0 or more.");
  }
  return Math.round(amount * 100) / 100;
}

function validateDueDay(dueDay: number | null): number | null {
  if (dueDay === null) return null;
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    throw new Error("Due day must be between 1 and 31.");
  }
  return dueDay;
}

/** All bills for a user, ordered by due day then name. */
export async function fetchBills(userId: string): Promise<BudgetBillRow[]> {
  const { data, error } = await supabase
    .from("budget_bills")
    .select("*")
    .eq("user_id", userId)
    .order("due_day", { ascending: true, nullsFirst: false })
    .order("name", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function createBill(userId: string, input: BillCreateInput): Promise<BudgetBillRow> {
  const { data, error } = await supabase
    .from("budget_bills")
    .insert({
      user_id: userId,
      name: normalizeBillName(input.name),
      amount: validateAmount(input.amount),
      due_day: validateDueDay(input.due_day ?? null),
      category: input.category ?? null,
      recurrence: input.recurrence ?? "monthly",
      is_paid: false,
      last_paid_at: null,
      currency: input.currency ?? "CAD",
      notes: input.notes ?? null,
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Bill could not be created.");
  return data;
}

export async function updateBill(
  userId: string,
  billId: string,
  patch: BillUpdateInput,
): Promise<BudgetBillRow> {
  const update: BudgetBillUpdate = {};

  if (patch.name !== undefined) update.name = normalizeBillName(patch.name);
  if (patch.amount !== undefined) update.amount = validateAmount(patch.amount);
  if (patch.due_day !== undefined) update.due_day = validateDueDay(patch.due_day);
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.recurrence !== undefined) update.recurrence = patch.recurrence;
  if (patch.currency !== undefined) update.currency = patch.currency;
  if (patch.notes !== undefined) update.notes = patch.notes;

  const { data, error } = await supabase
    .from("budget_bills")
    .update(update)
    .eq("id", billId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Bill not found or could not be updated.");
  return data;
}

export async function deleteBill(userId: string, billId: string): Promise<void> {
  const { data, error } = await supabase
    .from("budget_bills")
    .delete()
    .eq("id", billId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Bill not found or already deleted.");
}

/**
 * Mark a bill paid and log a linked expense for today.
 * - Claims the unpaid → paid transition with a conditional update (idempotent:
 *   an already-paid bill returns `expense: null` and creates nothing new).
 * - If the expense insert fails, reverts the bill to unpaid and throws.
 */
export async function markBillPaid(
  userId: string,
  bill: BudgetBillRow,
  now: Date = new Date(),
): Promise<MarkBillPaidResult> {
  const nowIso = now.toISOString();

  const { data: updatedBill, error: billError } = await supabase
    .from("budget_bills")
    .update({ is_paid: true, last_paid_at: nowIso })
    .eq("id", bill.id)
    .eq("user_id", userId)
    .eq("is_paid", false)
    .select("*")
    .maybeSingle();

  if (billError) throw billError;

  if (!updatedBill) {
    const { data: existing, error: existingError } = await supabase
      .from("budget_bills")
      .select("*")
      .eq("id", bill.id)
      .eq("user_id", userId)
      .maybeSingle();

    if (existingError) throw existingError;
    if (existing?.is_paid) {
      return { bill: existing, expense: null };
    }
    throw new Error("Bill not found or could not be marked paid.");
  }

  const payment = buildBillPaymentExpense(updatedBill, now);

  const { data: expense, error: expenseError } = await supabase
    .from("expenses")
    .insert({
      user_id: userId,
      bill_id: payment.bill_id,
      title: payment.title,
      amount: payment.amount,
      category: payment.category,
      spent_on: payment.spent_on,
      note: payment.note,
    })
    .select("*")
    .maybeSingle();

  if (expenseError || !expense) {
    // Compensation: keep bill state and expense log consistent. If the revert
    // also fails, surface it so the user does not see a paid bill with no
    // matching expense row and no explanation.
    const { error: revertError } = await supabase
      .from("budget_bills")
      .update({ is_paid: false, last_paid_at: null })
      .eq("id", updatedBill.id)
      .eq("user_id", userId);

    if (revertError) {
      throw new Error(
        "Bill payment could not be recorded, and the bill could not be reset to unpaid. Refresh and try again.",
      );
    }
    throw expenseError ?? new Error("Bill payment could not be recorded.");
  }

  return { bill: updatedBill, expense };
}

export { getBudgetErrorMessage };

