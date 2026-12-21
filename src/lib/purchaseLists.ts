import type { PurchaseListPayload } from "@/lib/purchaseRules";
import { supabase } from "@/lib/supabase";
import type {
  PurchaseListInsert,
  PurchaseListRow,
  PurchaseListType,
  PurchaseListUpdate,
} from "@/types/contracts";

/**
 * Purchase Lists data access (`purchase_lists`, migration `012_v121_polish.sql`).
 * Shared by Supplies -> Purchase List and Budget -> Purchases. Every write is
 * scoped by `user_id` and verified by returning the written row; RLS enforces
 * ownership server-side too.
 */

export type PurchaseListCreateInput = PurchaseListPayload;

export interface PurchaseListUpdateInput {
  name?: string;
  list_type?: PurchaseListType;
  notes?: string | null;
}

/** All purchase lists for a user, newest first. */
export async function fetchPurchaseLists(userId: string): Promise<PurchaseListRow[]> {
  const { data, error } = await supabase
    .from("purchase_lists")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createPurchaseList(
  userId: string,
  input: PurchaseListCreateInput,
): Promise<PurchaseListRow> {
  const row: PurchaseListInsert = {
    user_id: userId,
    name: input.name,
    list_type: input.list_type,
    notes: input.notes,
  };

  const { data, error } = await supabase
    .from("purchase_lists")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Purchase list could not be created.");
  return data;
}

export async function updatePurchaseList(
  userId: string,
  listId: string,
  patch: PurchaseListUpdateInput,
): Promise<PurchaseListRow> {
  const update: PurchaseListUpdate = {};
  if (patch.name !== undefined) update.name = patch.name;
  if (patch.list_type !== undefined) update.list_type = patch.list_type;
  if (patch.notes !== undefined) update.notes = patch.notes;

  if (Object.keys(update).length === 0) {
    throw new Error("Nothing to update for this purchase list.");
  }

  const { data, error } = await supabase
    .from("purchase_lists")
    .update(update)
    .eq("id", listId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Purchase list not found or could not be updated.");
  return data;
}

/** Delete a list; items keep their `list_name` label (FK is ON DELETE SET NULL). */
export async function deletePurchaseList(userId: string, listId: string): Promise<void> {
  const { data, error } = await supabase
    .from("purchase_lists")
    .delete()
    .eq("id", listId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Purchase list not found or already deleted.");
}
