import { supabase } from "@/lib/supabase";

/**
 * Current Funds data access (`profiles.current_funds`, migration
 * `009_current_funds_supplies_address.sql`): the user-editable money on hand,
 * auto-adjusted when expenses, bill payments, or bought purchases are spent.
 */

function validateFundsAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Current Funds must be a number of 0 or more.");
  }
  return Math.round(amount * 100) / 100;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function fetchCurrentFunds(userId: string): Promise<number> {
  const { data, error } = await supabase
    .from("profiles")
    .select("current_funds")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data?.current_funds ?? 0;
}

/** Set Current Funds to a user-entered amount (CAD, 0 or more). */
export async function updateCurrentFunds(userId: string, amount: number): Promise<number> {
  const next = validateFundsAmount(amount);
  const { data, error } = await supabase
    .from("profiles")
    .update({ current_funds: next })
    .eq("user_id", userId)
    .select("current_funds")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Profile not found or Current Funds could not be saved.");
  return data.current_funds ?? next;
}

/** Best-effort delta adjustment (negative = spend). Returns the new value. */
export async function adjustCurrentFunds(userId: string, delta: number): Promise<number> {
  if (!Number.isFinite(delta) || delta === 0) return fetchCurrentFunds(userId);
  const current = await fetchCurrentFunds(userId);
  const next = roundMoney(current + delta);
  const { data, error } = await supabase
    .from("profiles")
    .update({ current_funds: next })
    .eq("user_id", userId)
    .select("current_funds")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Profile not found or Current Funds could not be updated.");
  return data.current_funds ?? next;
}
