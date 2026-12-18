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

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  id: "ID",
  lease: "Lease",
  insurance: "Insurance",
  medical: "Medical",
  pet: "Pet",
  warranty: "Warranty",
  tax: "Tax",
  other: "Other",
};

export function getDocumentTypeLabel(type: DocumentType): string {
  return DOCUMENT_TYPE_LABELS[type];
}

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

/** Strip paths/unsafe characters from a selected file name; falls back to "document". */
export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, MAX_FILENAME_LENGTH)
    .replace(/^[-.]+|[-.]+$/g, "");
  return cleaned.length > 0 ? cleaned : "document";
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
