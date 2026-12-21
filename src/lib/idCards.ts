import { supabase } from "@/lib/supabase";
import type { IdCardPayload } from "@/lib/idCardRules";
import type { IdCardInsert, IdCardRow, IdCardUpdate } from "@/types/contracts";

/**
 * ID cards data layer (migration `015_ids_and_contacts.sql`, v1.4). Own-row
 * RLS; every write is user-scoped and row-verified. `front_photo_path` /
 * `back_photo_path` hold private `vault` Storage object paths only — the UI
 * resolves short-lived signed URLs for preview. `deleteIdCard` returns the
 * deleted row so the context can best-effort remove its Vault objects.
 */

export type IdCardCreateInput = IdCardPayload & {
  front_photo_path?: string | null;
  back_photo_path?: string | null;
};
export type IdCardUpdateInput = Partial<IdCardCreateInput>;

/** Full save payload built by the form modal (validated draft + scan paths). */
export type IdCardSavePayload = IdCardPayload & {
  front_photo_path: string | null;
  back_photo_path: string | null;
};

const ID_CARD_COLUMNS =
  "id, user_id, card_type, label, holder_name, document_number, issuing_region, issue_date, expiry_date, front_photo_path, back_photo_path, notes, created_at, updated_at";

function normalizeLabel(label: string): string {
  const trimmed = label.trim();
  if (trimmed.length === 0) throw new Error("ID card label is required.");
  return trimmed;
}

/** All ID cards for a user, alphabetical by label. */
export async function fetchIdCards(userId: string): Promise<IdCardRow[]> {
  const { data, error } = await supabase
    .from("id_cards")
    .select(ID_CARD_COLUMNS)
    .eq("user_id", userId)
    .order("label", { ascending: true });

  if (error) throw error;
  return (data ?? []) as IdCardRow[];
}

export async function createIdCard(userId: string, input: IdCardCreateInput): Promise<IdCardRow> {
  const insert: IdCardInsert = {
    user_id: userId,
    ...input,
    label: normalizeLabel(input.label),
  };

  const { data, error } = await supabase
    .from("id_cards")
    .insert(insert)
    .select(ID_CARD_COLUMNS)
    .single();

  if (error) throw error;
  return data as IdCardRow;
}

export async function updateIdCard(
  userId: string,
  cardId: string,
  patch: IdCardUpdateInput,
): Promise<IdCardRow> {
  const update: IdCardUpdate = { ...patch, updated_at: new Date().toISOString() };
  if (patch.label !== undefined) update.label = normalizeLabel(patch.label);

  const { data, error } = await supabase
    .from("id_cards")
    .update(update)
    .eq("id", cardId)
    .eq("user_id", userId)
    .select(ID_CARD_COLUMNS)
    .single();

  if (error) throw error;
  return data as IdCardRow;
}

/** Deletes the row and returns it (caller cleans up its Vault objects best-effort). */
export async function deleteIdCard(userId: string, cardId: string): Promise<IdCardRow> {
  const { data, error } = await supabase
    .from("id_cards")
    .delete()
    .eq("id", cardId)
    .eq("user_id", userId)
    .select(ID_CARD_COLUMNS)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("ID card not found or already deleted.");
  return data as IdCardRow;
}
