import { supabase } from "@/lib/supabase";
import type { DocumentRow, DocumentType, DocumentUpdate } from "@/types/contracts";

/**
 * Vault document metadata access. Files live in the private `vault` Storage
 * bucket (per-user folder RLS); `storage_path` holds the object path and the UI
 * resolves short-lived signed URLs for previews.
 */

export interface DocumentCreateInput {
  title: string;
  doc_type: DocumentType;
  storage_path: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  notes?: string | null;
}

export type DocumentUpdateInput = Partial<DocumentCreateInput>;

function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    throw new Error("Document title is required.");
  }
  return trimmed;
}

/** All document metadata for a user, newest first. */
export async function fetchDocuments(userId: string): Promise<DocumentRow[]> {
  const { data, error } = await supabase
    .from("documents")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createDocument(
  userId: string,
  input: DocumentCreateInput,
): Promise<DocumentRow> {
  const storagePath = input.storage_path.trim();
  if (storagePath.length === 0) {
    throw new Error("Document storage path is missing.");
  }

  const { data, error } = await supabase
    .from("documents")
    .insert({
      user_id: userId,
      title: normalizeTitle(input.title),
      doc_type: input.doc_type,
      storage_path: storagePath,
      mime_type: input.mime_type ?? null,
      size_bytes: input.size_bytes ?? null,
      notes: input.notes ?? null,
    })
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Document could not be created.");
  return data;
}

export async function updateDocument(
  userId: string,
  documentId: string,
  patch: DocumentUpdateInput,
): Promise<DocumentRow> {
  const update: DocumentUpdate = {};

  if (patch.title !== undefined) update.title = normalizeTitle(patch.title);
  if (patch.doc_type !== undefined) update.doc_type = patch.doc_type;
  if (patch.storage_path !== undefined) {
    const storagePath = patch.storage_path.trim();
    if (storagePath.length === 0) throw new Error("Document storage path is missing.");
    update.storage_path = storagePath;
  }
  if (patch.mime_type !== undefined) update.mime_type = patch.mime_type;
  if (patch.size_bytes !== undefined) update.size_bytes = patch.size_bytes;
  if (patch.notes !== undefined) update.notes = patch.notes;

  const { data, error } = await supabase
    .from("documents")
    .update(update)
    .eq("id", documentId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Document not found or could not be updated.");
  return data;
}

export async function deleteDocument(userId: string, documentId: string): Promise<void> {
  const { data, error } = await supabase
    .from("documents")
    .delete()
    .eq("id", documentId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Document not found or already deleted.");
}

export function getDocumentErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while updating your documents. Please try again.";
}
