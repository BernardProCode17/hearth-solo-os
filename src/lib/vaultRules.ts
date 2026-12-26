import { getDocumentTypeLabel } from "@/lib/regionalTypes";
import type { DocumentType, IsoTimestamp } from "@/types/contracts";

/**
 * Pure Vault rules for Vault (#5): filename sanitization, storage-path
 * building (owner-folder first segment for RLS), search/sort, and labels.
 * Zero runtime dependencies (type-only imports).
 */

export interface DocumentLike {
  id: string;
  title: string;
  doc_type: DocumentType;
  storage_path: string;
  notes: string | null;
  updated_at: IsoTimestamp;
  created_at?: IsoTimestamp;
}

export { DOCUMENT_TYPE_LABELS, getDocumentTypeLabel } from "@/lib/regionalTypes";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MAX_FILENAME_LENGTH = 80;
const MAX_EXTENSION_LENGTH = 8;

/** Lowercase extension (no dot) for one of the 6 allowed Vault MIME types. */
const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

/** Extension for one of the 6 allowed Vault MIME types, or null. */
export function getVaultExtensionForMime(mimeType: string | null | undefined): string | null {
  const normalized = (mimeType ?? "").trim().toLowerCase();
  return EXTENSION_BY_MIME_TYPE[normalized] ?? null;
}

/** Best MIME type for a picked file name when the picker reported none. */
export function inferVaultMimeType(fileName: string | null | undefined): string | null {
  const base = (fileName ?? "").split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return null;
  const extension = base.slice(dot + 1).trim().toLowerCase();
  return MIME_BY_EXTENSION[extension] ?? null;
}

function normalizeExtension(value: string): string | null {
  const extension = value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  if (extension.length === 0 || extension.length > MAX_EXTENSION_LENGTH) return null;
  return extension;
}

function cleanFileSegment(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9._-]/g, "-")
    .replace(/\.{2,}/g, "-")
    .replace(/-+/g, "-")
    .replace(/[-.]+$/g, "")
    .replace(/^[-.]+/g, "")
    .slice(0, MAX_FILENAME_LENGTH - MAX_EXTENSION_LENGTH - 1)
    .replace(/[-.]+$/g, "")
    .replace(/^[-.]+/g, "");
}

/**
 * Strip paths, spaces, parentheses and special characters from a selected file
 * name while preserving its extension (v1.14.1): "My Scan (1).PDF" →
 * "My-Scan-1.pdf". The extension falls back to the MIME-derived type when the
 * picked name has none, and a name that cleans down to nothing becomes
 * "document". Idempotent — a sanitized name sanitizes to itself.
 */
export function sanitizeFileName(fileName: string, mimeType?: string | null): string {
  const base = (fileName.split(/[\\/]/).pop() ?? "").trim();
  const dot = base.lastIndexOf(".");
  const hasExtension = dot > 0 && dot < base.length - 1;
  const rawStem = hasExtension ? base.slice(0, dot) : base;
  const rawExtension = hasExtension ? base.slice(dot + 1) : "";
  const extension = normalizeExtension(rawExtension) ?? getVaultExtensionForMime(mimeType);
  const stem = cleanFileSegment(rawStem) || "document";
  return extension ? `${stem}.${extension}` : stem;
}

/** Maximum files accepted in one Vault batch (v1.14.1) — one row per file. */
export const MAX_VAULT_DOCUMENT_FILES = 10;

/**
 * Title for one file in a Vault batch (v1.14.1): a single file keeps the typed
 * title, a multi-file batch becomes "<title> — <file name without extension>"
 * so every row stays identifiable.
 */
export function buildDocumentTitleForFile(
  baseTitle: string,
  fileName: string,
  index: number,
  total: number,
): string {
  const title = baseTitle.trim() || "Document";
  if (total <= 1) return title;
  const leaf = (fileName.split(/[\\/]/).pop() ?? "").trim();
  const dot = leaf.lastIndexOf(".");
  const displayName = (dot > 0 ? leaf.slice(0, dot) : leaf).trim();
  const fallback = `Document ${index + 1}`;
  return `${title} — ${displayName.length > 0 ? displayName : fallback}`.slice(0, 120);
}

/**
 * Storage object path: `<userId>/<timestamp>-<safeFileName>`.
 * The first folder is always the user id so `storage.objects` RLS
 * (`(storage.foldername(name))[1] = auth.uid()::text`) matches.
 */
export function buildVaultStoragePath(
  userId: string,
  fileName: string,
  now: number = Date.now(),
): string {
  const owner = userId.trim();
  if (owner.length === 0) {
    throw new Error("A signed-in user is required to store files.");
  }
  return `${owner}/${now}-${sanitizeFileName(fileName)}`;
}

/** Sub-folder inside the private `vault` bucket used by maintenance photos. */
export const MAINTENANCE_PHOTO_FOLDER = "maintenance";

/** Maximum number of photos kept on a single maintenance request. */
export const MAX_MAINTENANCE_PHOTOS = 6;

/**
 * Maintenance photo object path: `<userId>/maintenance/<timestamp>-<safeFileName>`.
 * The first folder is still the user id, so the `vault` bucket RLS
 * (`(storage.foldername(name))[1] = auth.uid()::text`) allows it unchanged.
 */
export function buildMaintenanceStoragePath(
  userId: string,
  fileName: string,
  now: number = Date.now(),
): string {
  const owner = userId.trim();
  if (owner.length === 0) {
    throw new Error("A signed-in user is required to store files.");
  }
  return `${owner}/${MAINTENANCE_PHOTO_FOLDER}/${now}-${sanitizeFileName(fileName)}`;
}

/** Sub-folder inside the private `vault` bucket used by note photos (v1.6.1). */
export const NOTES_PHOTO_FOLDER = "notes";

/** Maximum number of photos kept on a single note (v1.6.1). */
export const MAX_NOTE_PHOTOS = 6;

/**
 * Note photo object path: `<userId>/notes/<timestamp>-<safeFileName>`.
 * The first folder is still the user id, so the `vault` bucket RLS
 * (`(storage.foldername(name))[1] = auth.uid()::text`) allows it unchanged.
 */
export function buildNoteStoragePath(
  userId: string,
  fileName: string,
  now: number = Date.now(),
): string {
  const owner = userId.trim();
  if (owner.length === 0) {
    throw new Error("A signed-in user is required to store files.");
  }
  return `${owner}/${NOTES_PHOTO_FOLDER}/${now}-${sanitizeFileName(fileName)}`;
}

/** Sub-folder inside the private `vault` bucket used by vehicle photos (v1.9.0). */
export const VEHICLE_PHOTO_FOLDER = "vehicles";

/**
 * Vehicle photo object path: `<userId>/vehicles/<timestamp>-<safeFileName>`.
 * The first folder is still the user id, so the `vault` bucket RLS
 * (`(storage.foldername(name))[1] = auth.uid()::text`) allows it unchanged.
 */
export function buildVehiclePhotoStoragePath(
  userId: string,
  fileName: string,
  now: number = Date.now(),
): string {
  const owner = userId.trim();
  if (owner.length === 0) {
    throw new Error("A signed-in user is required to store files.");
  }
  return `${owner}/${VEHICLE_PHOTO_FOLDER}/${now}-${sanitizeFileName(fileName)}`;
}

/** Sub-folder inside the private `vault` bucket used by support screenshots (v1.10.0). */
export const SUPPORT_SCREENSHOT_FOLDER = "support";

/**
 * Support screenshot object path: `<userId>/support/<timestamp>-<safeFileName>`.
 * The first folder is still the user id, so the `vault` bucket RLS
 * (`(storage.foldername(name))[1] = auth.uid()::text`) allows it unchanged.
 */
export function buildSupportScreenshotPath(
  userId: string,
  fileName: string,
  now: number = Date.now(),
): string {
  const owner = userId.trim();
  if (owner.length === 0) {
    throw new Error("A signed-in user is required to store files.");
  }
  return `${owner}/${SUPPORT_SCREENSHOT_FOLDER}/${now}-${sanitizeFileName(fileName)}`;
}

/** Metadata-only rows created by Quick Create use a `pending/...` placeholder path. */
export function isPendingStoragePath(storagePath: string): boolean {
  return storagePath.startsWith("pending/");
}

export function formatFileSize(bytes: number | null): string | null {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) return null;
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getDocumentFileLabel(doc: {
  storage_path: string;
  size_bytes?: number | null;
}): string {
  if (isPendingStoragePath(doc.storage_path)) return "No file yet";
  const size = formatFileSize(doc.size_bytes ?? null);
  return size ?? "File attached";
}

/** Case-insensitive token search across title, notes, and document type label. */
export function filterDocuments<
  T extends Pick<DocumentLike, "title" | "notes" | "doc_type">,
>(documents: T[], query: string): T[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  if (tokens.length === 0) return [...documents];

  return documents.filter((doc) => {
    const haystack = `${doc.title} ${doc.notes ?? ""} ${getDocumentTypeLabel(doc.doc_type)}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

function timestampValue(value: string | undefined | null): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Newest updated first, then newest created, then id. */
export function sortDocumentsForVault<T extends DocumentLike>(documents: T[]): T[] {
  return [...documents].sort((a, b) => {
    const updatedDiff = timestampValue(b.updated_at) - timestampValue(a.updated_at);
    if (updatedDiff !== 0) return updatedDiff;

    const createdDiff = timestampValue(b.created_at) - timestampValue(a.created_at);
    if (createdDiff !== 0) return createdDiff;

    return a.id.localeCompare(b.id);
  });
}

export function selectDocuments<T extends DocumentLike>(documents: T[], query: string): T[] {
  return sortDocumentsForVault(filterDocuments(documents, query));
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatShortDate(isoDate: string, referenceIso: string): string {
  const [yearPart, monthPart, dayPart] = isoDate.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  const day = Number(dayPart);
  const monthLabel = MONTHS_SHORT[month - 1] ?? "";
  const referenceYear = Number(referenceIso.split("-")[0]);
  const label = `${monthLabel} ${day}`;
  return year !== referenceYear ? `${label}, ${year}` : label;
}

/** "Updated today" / "Updated Dec 15" (+ year when different). */
export function getDocumentUpdatedLabel(updatedAt: IsoTimestamp, todayIso: string): string {
  const parsed = new Date(updatedAt);
  if (Number.isNaN(parsed.getTime())) return "Updated recently";

  const localDate = toLocalIsoDate(parsed);
  if (localDate === todayIso) return "Updated today";
  return `Updated ${formatShortDate(localDate, todayIso)}`;
}

/** Matches the private `vault` bucket file_size_limit (20 MB, migrations 004/006). */
export const VAULT_MAX_BYTES = 20 * 1024 * 1024;

/**
 * Strict Vault MIME allowlist — matches `allowed_mime_types` on the private
 * `vault` bucket in `006_vault_mime_allowlist.sql`. PDF plus common phone/scan
 * image formats only (blocks HTML/SVG/JS/executable, text, Office, ZIP, and
 * unknown/missing MIME types).
 */
export const VAULT_ALLOWED_MIME_TYPES: readonly string[] = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export function normalizeVaultMimeType(mimeType: string | null | undefined): string {
  const normalized = (mimeType ?? "").trim().toLowerCase();
  if (normalized.length === 0) return "application/octet-stream";
  // Some Android providers report the legacy alias for JPEG.
  if (normalized === "image/jpg") return "image/jpeg";
  return normalized;
}

/**
 * Validate a Vault upload before reading bytes: strict PDF/image allowlist
 * (blocks HTML/SVG/JS/executable types and unknown/missing MIME types) and
 * enforce the 20 MB bucket limit up front. v1.14.1: when the picker reports no
 * MIME type, the file name extension (pdf/jpg/jpeg/png/webp/heic/heif) is used
 * to infer one of the 6 allowed types.
 */
export function validateVaultFile(file: {
  mimeType?: string | null;
  size?: number | null;
  fileName?: string | null;
}): { ok: true; mimeType: string } | { ok: false; error: string } {
  const reported = (file.mimeType ?? "").trim();
  const inferred = reported.length > 0 ? reported : inferVaultMimeType(file.fileName ?? null);
  const mimeType = normalizeVaultMimeType(inferred);
  if (!VAULT_ALLOWED_MIME_TYPES.includes(mimeType)) {
    return { ok: false, error: "Choose a PDF, JPEG, PNG, WebP, or HEIC image." };
  }
  if (file.size != null) {
    if (!Number.isFinite(file.size) || file.size <= 0) {
      return { ok: false, error: "The selected file is empty." };
    }
    if (file.size > VAULT_MAX_BYTES) {
      return { ok: false, error: "Choose a file 20 MB or smaller." };
    }
  }
  return { ok: true, mimeType };
}
