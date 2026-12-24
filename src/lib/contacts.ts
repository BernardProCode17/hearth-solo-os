import { supabase } from "@/lib/supabase";
import type { ContactPayload } from "@/lib/contactRules";
import type { ContactInsert, ContactRow, ContactUpdate } from "@/types/contracts";

/**
 * Contacts data layer (migration `015_ids_and_contacts.sql`, v1.4). Own-row
 * RLS; every write is user-scoped and row-verified.
 */

export type ContactCreateInput = ContactPayload;
export type ContactUpdateInput = Partial<ContactPayload>;

const CONTACT_COLUMNS =
  "id, user_id, full_name, relationship, phone, email, address, address_unit, city, region, postal_code, country_code, social_handles, social_links, notes, is_favorite, created_at, updated_at";

function normalizeName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) throw new Error("Contact name is required.");
  return trimmed;
}

/** All contacts for a user, alphabetical by name. */
export async function fetchContacts(userId: string): Promise<ContactRow[]> {
  const { data, error } = await supabase
    .from("contacts")
    .select(CONTACT_COLUMNS)
    .eq("user_id", userId)
    .order("full_name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as ContactRow[];
}

export async function createContact(userId: string, input: ContactCreateInput): Promise<ContactRow> {
  const insert: ContactInsert = {
    user_id: userId,
    ...input,
    full_name: normalizeName(input.full_name),
  };

  const { data, error } = await supabase
    .from("contacts")
    .insert(insert)
    .select(CONTACT_COLUMNS)
    .single();

  if (error) throw error;
  return data as ContactRow;
}

export async function updateContact(
  userId: string,
  contactId: string,
  patch: ContactUpdateInput,
): Promise<ContactRow> {
  const update: ContactUpdate = { ...patch, updated_at: new Date().toISOString() };
  if (patch.full_name !== undefined) update.full_name = normalizeName(patch.full_name);

  const { data, error } = await supabase
    .from("contacts")
    .update(update)
    .eq("id", contactId)
    .eq("user_id", userId)
    .select(CONTACT_COLUMNS)
    .single();

  if (error) throw error;
  return data as ContactRow;
}

export async function deleteContact(userId: string, contactId: string): Promise<void> {
  const { data, error } = await supabase
    .from("contacts")
    .delete()
    .eq("id", contactId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Contact not found or already deleted.");
}
