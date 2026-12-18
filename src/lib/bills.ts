import { supabase } from "@/lib/supabase";
import type { BudgetBillRow } from "@/types/contracts";

/**
 * Budget bills data access for calendar merging (read-only in [C5]).
 * Bill mutations / Mark Paid are added with the Budget screen in [C6].
 */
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
