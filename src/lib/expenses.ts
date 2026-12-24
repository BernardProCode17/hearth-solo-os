import { getBudgetErrorMessage } from "@/lib/budgetRules";
import { supabase } from "@/lib/supabase";
import type { ExpenseRow, ExpenseStatus, ExpenseUpdate, IsoDate } from "@/types/contracts";

/**
 * Expenses data access: CRUD for one-off spending (CAD). Every write is scoped
 * by `user_id` and row-verified; Quick Create [C7] reuses these functions.
 * v1.8.0: `status` (planned | purchased, migration 020) — omitted on insert so
 * the SQL default `purchased` applies for every existing caller.
 */

export interface ExpenseCreateInput {
  title: string;
  amount: number;
  category?: string | null;
  spent_on?: IsoDate;
  bill_id?: string | null;
  note?: string | null;
  /** `planned` | `purchased`; omitted → DB default `purchased`. */
  status?: ExpenseStatus;
}

export type ExpenseUpdateInput = Partial<ExpenseCreateInput>;

function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    throw new Error("Expense title is required.");
  }
  return trimmed;
}

function validateAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Amount must be a number of 0 or more.");
  }
  return Math.round(amount * 100) / 100;
}

/** All expenses for a user, newest first. */
export async function fetchExpenses(userId: string): Promise<ExpenseRow[]> {
  const { data, error } = await supabase
    .from("expenses")
    .select("*")
    .eq("user_id", userId)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createExpense(
  userId: string,
  input: ExpenseCreateInput,
): Promise<ExpenseRow> {
  const { data, error } = await supabase
    .from("expenses")
    .insert({
      user_id: userId,
      bill_id: input.bill_id ?? null,
      title: normalizeTitle(input.title),
      amount: validateAmount(input.amount),
      category: input.category ?? null,
      note: input.note ?? null,
      ...(input.spent_on !== undefined ? { spent_on: input.spent_on } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Expense could not be created.");
  return data;
}

export async function updateExpense(
  userId: string,
  expenseId: string,
  patch: ExpenseUpdateInput,
): Promise<ExpenseRow> {
  const update: ExpenseUpdate = {};

  if (patch.title !== undefined) update.title = normalizeTitle(patch.title);
  if (patch.amount !== undefined) update.amount = validateAmount(patch.amount);
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.spent_on !== undefined) update.spent_on = patch.spent_on;
  if (patch.bill_id !== undefined) update.bill_id = patch.bill_id;
  if (patch.note !== undefined) update.note = patch.note;
  if (patch.status !== undefined) update.status = patch.status;

  const { data, error } = await supabase
    .from("expenses")
    .update(update)
    .eq("id", expenseId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Expense not found or could not be updated.");
  return data;
}

export async function deleteExpense(userId: string, expenseId: string): Promise<void> {
  const { data, error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Expense not found or already deleted.");
}

export { getBudgetErrorMessage };
