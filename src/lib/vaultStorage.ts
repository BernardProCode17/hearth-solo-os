import { devLog, getErrorDetail } from "@/lib/devLog";
import { readPickedFileBytes } from "@/lib/localFile";
import {
  formatStorageErrorForDisplay,
  getStorageErrorInfo,
  normalizeStorageObjectPath,
} from "@/lib/privateImage";
import { supabase } from "@/lib/supabase";
import { getUploadBytesError } from "@/lib/uploadRules";
import {
  VAULT_MAX_BYTES,
  buildMaintenanceStoragePath,
  buildNoteStoragePath,
  buildSupportScreenshotPath,
  buildVehiclePhotoStoragePath,
  buildVaultStoragePath,
  isPendingStoragePath,
  sanitizeFileName,
  validateVaultFile,
} from "@/lib/vaultRules";

/**
 * Private Vault Storage operations (`vault` bucket, per-user folder RLS from
 * `004_vault_storage.sql`): upload bytes from a picked file, resolve short-lived
 * signed URLs for viewing, and remove stored objects on delete.
 */

export const VAULT_BUCKET = "vault";

export interface VaultFileInput {
  uri: string;
  name: string;
  mimeType?: string | null;
  size?: number | null;
}

export interface UploadedVaultFile {
  storage_path: string;
  mime_type: string;
  size_bytes: number | null;
}

export async function uploadVaultFile(
  userId: string,
  file: VaultFileInput,
  options: { folder?: "maintenance" | "notes" | "vehicles" | "support" } = {},
): Promise<UploadedVaultFile> {
  const validation = validateVaultFile({ mimeType: file.mimeType, size: file.size });
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  // v1.14.1: strip spaces/parentheses/special characters up front and keep the
  // extension (MIME-derived when the picked name has none) so the stored object
  // name is clean on every platform.
  const safeFileName = sanitizeFileName(file.name, validation.mimeType);
  const storagePath =
    options.folder === "maintenance"
      ? buildMaintenanceStoragePath(userId, safeFileName)
      : options.folder === "notes"
        ? buildNoteStoragePath(userId, safeFileName)
        : options.folder === "vehicles"
          ? buildVehiclePhotoStoragePath(userId, safeFileName)
          : options.folder === "support"
            ? buildSupportScreenshotPath(userId, safeFileName)
            : buildVaultStoragePath(userId, safeFileName);
  const contentType = validation.mimeType;

  let bytes: ArrayBuffer;
  try {
    // v1.5.3: expo-file-system on native, browser fetch with an ok-check on
    // web — never upload an HTTP error body (the old Android "File not found").
    bytes = await readPickedFileBytes(file.uri);
  } catch (error) {
    // v1.14.1: never swallow the real read failure — log it in dev and show
    // the detail in the dev banner, keep the friendly copy in release builds.
    const detail = getErrorDetail(error);
    devLog("Vault upload could not read the selected file", detail);
    throw new Error(
      __DEV__
        ? `Could not read the selected file (${detail}). Please try again.`
        : "Could not read the selected file. Please try again.",
    );
  }

  const bytesError = getUploadBytesError(bytes, {
    maxBytes: VAULT_MAX_BYTES,
    emptyMessage: "The selected file is empty.",
    unreadableMessage: "Could not read the selected file. Please try again.",
    tooLargeMessage: "Choose a file 20 MB or smaller.",
  });
  if (bytesError) {
    throw new Error(bytesError);
  }

  const { error } = await supabase.storage
    .from(VAULT_BUCKET)
    .upload(storagePath, bytes, { contentType, upsert: false });

  if (error) {
    throw new Error(error.message || "Could not upload the file to your Vault.");
  }

  return {
    storage_path: storagePath,
    mime_type: contentType,
    size_bytes: bytes.byteLength,
  };
}

/**
 * Signed URLs default to 300 seconds (v1.12.0, audit Low #1 — was 60 s) so
 * slower devices and browser hand-offs don't expire mid-open; each Open still
 * resolves a fresh URL through the signed-URL cache.
 */
export async function getVaultSignedUrl(storagePath: string, expiresIn = 300): Promise<string> {
  if (isPendingStoragePath(storagePath)) {
    throw new Error("No file uploaded for this document yet.");
  }
  const objectPath = normalizeStorageObjectPath("vault", storagePath);
  if (!objectPath) {
    throw new Error("This file path is not a valid private vault path.");
  }
  const { data, error } = await supabase.storage
    .from(VAULT_BUCKET)
    .createSignedUrl(objectPath, expiresIn);

  if (error || !data) {
    const info = getStorageErrorInfo(error, "Could not create a link for this document.");
    throw new Error(formatStorageErrorForDisplay(info));
  }
  return data.signedUrl;
}

export async function removeVaultFile(storagePath: string): Promise<void> {
  if (isPendingStoragePath(storagePath)) return;
  const { error } = await supabase.storage.from(VAULT_BUCKET).remove([storagePath]);
  if (error) {
    throw new Error(error.message || "Could not remove the stored file.");
  }
}

/** Remove several vault objects in one request (best-effort callers wrap in catch). */
export async function removeVaultFiles(storagePaths: string[]): Promise<void> {
  const targets = storagePaths.filter((path) => path.length > 0 && !isPendingStoragePath(path));
  if (targets.length === 0) return;
  const { error } = await supabase.storage.from(VAULT_BUCKET).remove(targets);
  if (error) {
    throw new Error(error.message || "Could not remove the stored files.");
  }
}

export function getVaultErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong with your Vault. Please try again.";
}
