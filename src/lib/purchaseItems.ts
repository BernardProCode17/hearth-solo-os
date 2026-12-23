import type { BoughtPayload, PurchasePayload } from "@/lib/purchaseRules";
import { supabase } from "@/lib/supabase";
import type {
  IsoTimestamp,
  PurchaseItemInsert,
  PurchaseItemRow,
  PurchaseItemUpdate,
} from "@/types/contracts";

/**
 * Buying / Purchase List data access (`purchase_items`, migration
 * `008_purchase_list.sql`). Every write is scoped by `user_id` and verified by
 * returning the updated row; RLS enforces ownership server-side too.
 */

export type PurchaseItemCreateInput = PurchasePayload;

export interface PurchaseItemUpdateInput extends Partial<PurchasePayload> {
  status?: PurchaseItemRow["status"];
  actual_price?: number | null;
  purchased_at?: IsoTimestamp | null;
  linked_expense_id?: string | null;
}

/** All purchase items for a user, newest first. */
export async function fetchPurchaseItems(userId: string): Promise<PurchaseItemRow[]> {
  const { data, error } = await supabase
    .from("purchase_items")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createPurchaseItem(
  userId: string,
  input: PurchaseItemCreateInput,
): Promise<PurchaseItemRow> {
  const row: PurchaseItemInsert = {
    user_id: userId,
    name: input.name,
    category: input.category,
    quantity: input.quantity,
    unit: input.unit,
    store_location: input.store_location,
    estimated_price: input.estimated_price,
    tax_exempt: input.tax_exempt ?? false,
    status: "planned",
    notes: input.notes,
    linked_supply_id: input.linked_supply_id,
    planned_date: input.planned_date,
    list_id: input.list_id,
    list_name: input.list_name,
  };

  const { data, error } = await supabase
    .from("purchase_items")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Purchase item could not be created.");
  return data;
}

export async function updatePurchaseItem(
  userId: string,
  itemId: string,
  patch: PurchaseItemUpdateInput,
): Promise<PurchaseItemRow> {
  const update: PurchaseItemUpdate = {};

  if (patch.name !== undefined) update.name = patch.name;
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.quantity !== undefined) update.quantity = patch.quantity;
  if (patch.unit !== undefined) update.unit = patch.unit;
  if (patch.store_location !== undefined) update.store_location = patch.store_location;
  if (patch.estimated_price !== undefined) update.estimated_price = patch.estimated_price;
  if (patch.tax_exempt !== undefined) update.tax_exempt = patch.tax_exempt;
  if (patch.notes !== undefined) update.notes = patch.notes;
  if (patch.linked_supply_id !== undefined) update.linked_supply_id = patch.linked_supply_id;
  if (patch.planned_date !== undefined) update.planned_date = patch.planned_date;
  if (patch.list_id !== undefined) update.list_id = patch.list_id;
  if (patch.list_name !== undefined) update.list_name = patch.list_name;
  if (patch.status !== undefined) update.status = patch.status;
  if (patch.actual_price !== undefined) update.actual_price = patch.actual_price;
  if (patch.purchased_at !== undefined) update.purchased_at = patch.purchased_at;
  if (patch.linked_expense_id !== undefined) update.linked_expense_id = patch.linked_expense_id;

  if (Object.keys(update).length === 0) {
    throw new Error("Nothing to update for this purchase item.");
  }

  const { data, error } = await supabase
    .from("purchase_items")
    .update(update)
    .eq("id", itemId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Purchase item not found or could not be updated.");
  return data;
}

export async function deletePurchaseItem(userId: string, itemId: string): Promise<void> {
  const { data, error } = await supabase
    .from("purchase_items")
    .delete()
    .eq("id", itemId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Purchase item not found or already deleted.");
}

export interface MarkPurchaseBoughtInput extends BoughtPayload {
  purchased_at: IsoTimestamp;
  linked_expense_id: string | null;
  linked_supply_id: string | null;
}

/** Move a planned item to History with its final price/quantity and links. */
export async function markPurchaseItemBought(
  userId: string,
  itemId: string,
  bought: MarkPurchaseBoughtInput,
): Promise<PurchaseItemRow> {
  const update: PurchaseItemUpdate = {
    status: "bought",
    quantity: bought.quantity,
    actual_price: bought.actual_price,
    purchased_at: bought.purchased_at,
    linked_expense_id: bought.linked_expense_id,
    linked_supply_id: bought.linked_supply_id,
  };

  const { data, error } = await supabase
    .from("purchase_items")
    .update(update)
    .eq("id", itemId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Purchase item not found or could not be marked bought.");
  return data;
}
