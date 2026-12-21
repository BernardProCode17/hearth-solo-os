import { supabase } from "@/lib/supabase";
import type { NotebookPayload } from "@/lib/noteRules";
import type { NotebookInsert, NotebookRow, NotebookUpdate } from "@/types/contracts";

/**
 * Notebooks data layer (migration 014_v131_polish.sql). Own-row RLS; every
 * write selects the row back so callers only see verified rows.
 * Deleting a notebook keeps its notes: `notes.notebook_id` is
 * `on delete set null`, and NotesContext mirrors that locally.
 */

export type NotebookCreateInput = NotebookPayload;

export interface NotebookUpdateInput {
  title?: string;
  color?: string | null;
}

const NOTEBOOK_COLUMNS = "id, user_id, title, color, created_at, updated_at";

export async function fetchNotebooks(userId: string): Promise<NotebookRow[]> {
  const { data, error } = await supabase
    .from("notebooks")
    .select(NOTEBOOK_COLUMNS)
    .eq("user_id", userId)
    .order("title", { ascending: true });

  if (error) throw error;
  return (data ?? []) as NotebookRow[];
}

export async function createNotebook(
  userId: string,
  input: NotebookCreateInput,
): Promise<NotebookRow> {
  const insert: NotebookInsert = {
    user_id: userId,
    title: input.title,
    color: input.color,
  };

  const { data, error } = await supabase
    .from("notebooks")
    .insert(insert)
    .select(NOTEBOOK_COLUMNS)
    .single();

  if (error) throw error;
  return data as NotebookRow;
}

export async function updateNotebook(
  userId: string,
  notebookId: string,
  patch: NotebookUpdateInput,
): Promise<NotebookRow> {
  const update: NotebookUpdate = {};
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.color !== undefined) update.color = patch.color;
  update.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from("notebooks")
    .update(update)
    .eq("id", notebookId)
    .eq("user_id", userId)
    .select(NOTEBOOK_COLUMNS)
    .single();

  if (error) throw error;
  return data as NotebookRow;
}

export async function deleteNotebook(userId: string, notebookId: string): Promise<void> {
  const { error } = await supabase
    .from("notebooks")
    .delete()
    .eq("id", notebookId)
    .eq("user_id", userId);

  if (error) throw error;
}
