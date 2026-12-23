import { supabase } from "@/lib/supabase";
import type { NoteRow, NoteUpdate } from "@/types/contracts";

/**
 * Notes data access: CRUD for searchable reference notes. Every write is
 * user-scoped and row-verified; the Notes screen (#10) builds on these in [C8].
 */

export interface NoteCreateInput {
  title: string;
  body?: string;
  pinned?: boolean;
  /** Optional notebook (v1.3.1); null/undefined = standalone single note. */
  notebook_id?: string | null;
  /** Private vault Storage paths for attached photos (v1.6.1; migration 018). */
  photo_paths?: string[];
}

export type NoteUpdateInput = Partial<NoteCreateInput>;

function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    throw new Error("Note title is required.");
  }
  return trimmed;
}

/** All notes for a user: pinned first, then most recently updated. */
export async function fetchNotes(userId: string): Promise<NoteRow[]> {
  const { data, error } = await supabase
    .from("notes")
    .select("*")
    .eq("user_id", userId)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createNote(userId: string, input: NoteCreateInput): Promise<NoteRow> {
  const { data, error } = await supabase
    .from("notes")
    .insert({
      user_id: userId,
      title: normalizeTitle(input.title),
      body: input.body ?? "",
      pinned: input.pinned ?? false,
      notebook_id: input.notebook_id ?? null,
      photo_paths: input.photo_paths ?? [],
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Note could not be created.");
  return data;
}

export async function updateNote(
  userId: string,
  noteId: string,
  patch: NoteUpdateInput,
): Promise<NoteRow> {
  const update: NoteUpdate = {};

  if (patch.title !== undefined) update.title = normalizeTitle(patch.title);
  if (patch.body !== undefined) update.body = patch.body;
  if (patch.pinned !== undefined) update.pinned = patch.pinned;
  if (patch.notebook_id !== undefined) update.notebook_id = patch.notebook_id;
  if (patch.photo_paths !== undefined) update.photo_paths = patch.photo_paths;

  const { data, error } = await supabase
    .from("notes")
    .update(update)
    .eq("id", noteId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Note not found or could not be updated.");
  return data;
}

/** Returns the deleted row's photo paths so callers can remove Vault objects best-effort. */
export async function deleteNote(
  userId: string,
  noteId: string,
): Promise<{ photo_paths: string[] }> {
  const { data, error } = await supabase
    .from("notes")
    .delete()
    .eq("id", noteId)
    .eq("user_id", userId)
    .select("id, photo_paths")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Note not found or already deleted.");
  const paths = (data as { photo_paths?: string[] | null }).photo_paths ?? [];
  return { photo_paths: paths.filter((path) => path.trim().length > 0) };
}

export function getNoteErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while updating your notes. Please try again.";
}
