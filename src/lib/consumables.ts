import { supabase } from "@/lib/supabase";
import type { ConsumableRow, ConsumableUpdate, IsoTimestamp } from "@/types/contracts";

/**
 * Consumables (supplies) data access: CRUD for inventory items. Quantity and
 * restock threshold are non-negative; names are unique per user (migration 002).
 */

export interface ConsumableCreateInput {
  name: string;
  category?: string | null;
  quantity?: number;
  unit?: string | null;
  restock_threshold?: number;
  /** Optional last-bought timestamp (set by the Purchases → Supplies sync). */
  last_restocked_at?: IsoTimestamp | null;
  /** Optional last-bought unit price (CAD). */
  last_price?: number | null;
}

export interface ConsumableUpdateInput extends Partial<ConsumableCreateInput> {
  /** Stamped by tap-to-restock in Supplies (#4) and the Purchases sync. */
  last_restocked_at?: IsoTimestamp | null;
  last_price?: number | null;
}

function validateOptionalPrice(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Price must be a number of 0 or more.");
  }
  return Math.round(value * 100) / 100;
}

function normalizeName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error("Supply name is required.");
  }
  return trimmed;
}

function validateQuantity(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a number of 0 or more.`);
  }
  return Math.round(value * 100) / 100;
}

/** All supplies for a user, alphabetical by name. */
export async function fetchConsumables(userId: string): Promise<ConsumableRow[]> {
  const { data, error } = await supabase
    .from("consumables")
    .select("*")
    .eq("user_id", userId)
    .order("name", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function createConsumable(
  userId: string,
  input: ConsumableCreateInput,
): Promise<ConsumableRow> {
  const { data, error } = await supabase
    .from("consumables")
    .insert({
      user_id: userId,
      name: normalizeName(input.name),
      category: input.category ?? null,
      quantity: validateQuantity(input.quantity ?? 1, "Quantity"),
      unit: input.unit ?? null,
      restock_threshold: validateQuantity(input.restock_threshold ?? 1, "Restock threshold"),
      last_restocked_at: input.last_restocked_at ?? null,
      last_price: validateOptionalPrice(input.last_price),
    })
    .select("*")
    .maybeSingle();

  if (error) {
    if ((error as { code?: string | null }).code === "23505") {
      throw new Error("A supply with this name already exists.");
    }
    throw error;
  }
  if (!data) throw new Error("Supply could not be created.");
  return data;
}

export async function updateConsumable(
  userId: string,
  consumableId: string,
  patch: ConsumableUpdateInput,
): Promise<ConsumableRow> {
  const update: ConsumableUpdate = {};

  if (patch.name !== undefined) update.name = normalizeName(patch.name);
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.quantity !== undefined) update.quantity = validateQuantity(patch.quantity, "Quantity");
  if (patch.unit !== undefined) update.unit = patch.unit;
  if (patch.restock_threshold !== undefined) {
    update.restock_threshold = validateQuantity(patch.restock_threshold, "Restock threshold");
  }
  if (patch.last_restocked_at !== undefined) {
    update.last_restocked_at = patch.last_restocked_at;
  }
  if (patch.last_price !== undefined) {
    update.last_price = validateOptionalPrice(patch.last_price);
  }

  const { data, error } = await supabase
    .from("consumables")
    .update(update)
    .eq("id", consumableId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) {
    if ((error as { code?: string | null }).code === "23505") {
      throw new Error("A supply with this name already exists.");
    }
    throw error;
  }
  if (!data) throw new Error("Supply not found or could not be updated.");
  return data;
}

export async function deleteConsumable(userId: string, consumableId: string): Promise<void> {
  const { data, error } = await supabase
    .from("consumables")
    .delete()
    .eq("id", consumableId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Supply not found or already deleted.");
}

export function getConsumableErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while updating your supplies. Please try again.";
}
