import { supabase } from "@/lib/supabase";
import { getWorkErrorMessage } from "@/lib/workRules";
import type {
  IncomeEntryRow,
  IncomeEntryUpdate,
  IsoDate,
  OtherIncomeCategory,
} from "@/types/contracts";

/**
 * Other / jobless income data access (v1.9.0, migration 022): CRUD for
 * `income_entries`. Every write is scoped by `user_id` and row-verified;
 * the Work screen's "Other income" section and Budget → ExIn reuse these.
 */

export interface IncomeEntryCreateInput {
  label: string;
  category?: OtherIncomeCategory;
  amount: number;
  received_on?: IsoDate;
  notes?: string | null;
}

export type IncomeEntryUpdateInput = Partial<IncomeEntryCreateInput>;

function normalizeLabel(label: string): string {
  const trimmed = label.trim();
  if (trimmed.length === 0) {
    throw new Error("Income name is required.");
  }
  return trimmed;
}

function validateAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Amount must be a number of 0 or more.");
  }
  return Math.round(amount * 100) / 100;
}

/** All other-income entries for a user, newest first. */
export async function fetchIncomeEntries(userId: string): Promise<IncomeEntryRow[]> {
  const { data, error } = await supabase
    .from("income_entries")
    .select("*")
    .eq("user_id", userId)
    .order("received_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createIncomeEntry(
  userId: string,
  input: IncomeEntryCreateInput,
): Promise<IncomeEntryRow> {
  const { data, error } = await supabase
    .from("income_entries")
    .insert({
      user_id: userId,
      label: normalizeLabel(input.label),
      amount: validateAmount(input.amount),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.received_on !== undefined ? { received_on: input.received_on } : {}),
      notes: input.notes ?? null,
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Income entry could not be created.");
  return data;
}

export async function updateIncomeEntry(
  userId: string,
  incomeEntryId: string,
  patch: IncomeEntryUpdateInput,
): Promise<IncomeEntryRow> {
  const update: IncomeEntryUpdate = {};

  if (patch.label !== undefined) update.label = normalizeLabel(patch.label);
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.amount !== undefined) update.amount = validateAmount(patch.amount);
  if (patch.received_on !== undefined) update.received_on = patch.received_on;
  if (patch.notes !== undefined) update.notes = patch.notes;

  const { data, error } = await supabase
    .from("income_entries")
    .update(update)
    .eq("id", incomeEntryId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Income entry not found or could not be updated.");
  return data;
}

export async function deleteIncomeEntry(userId: string, incomeEntryId: string): Promise<void> {
  const { data, error } = await supabase
    .from("income_entries")
    .delete()
    .eq("id", incomeEntryId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Income entry not found or already deleted.");
}

export { getWorkErrorMessage as getIncomeErrorMessage };
