/**
 * Pure helpers for private Storage images (v1.5.2): storage-path normalization
 * before `createSignedUrl`, StorageError detail extraction, and image MIME
 * inference for Android picks whose `mimeType` is missing. Zero runtime
 * dependencies so it can be executed with Node.
 */

export type PrivateImageBucket = "vault" | "avatars";

export interface StorageErrorInfo {
  message: string;
  /** HTTP-style status when the Storage client reported one. */
  statusCode: number | null;
  /** Storage error code (e.g. "not_found", "InvalidSignature"). */
  code: string | null;
}

function readRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

export function getStorageErrorInfo(error: unknown, fallback: string): StorageErrorInfo {
  const record = readRecord(error);
  if (!record) return { message: fallback, statusCode: null, code: null };

  const rawMessage = record.message;
  const message =
    typeof rawMessage === "string" && rawMessage.trim().length > 0 ? rawMessage.trim() : fallback;

  let statusCode: number | null = null;
  for (const candidate of [record.status, record.statusCode]) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      statusCode = candidate;
      break;
    }
    if (typeof candidate === "string" && /^\d{3}$/.test(candidate.trim())) {
      statusCode = Number(candidate.trim());
      break;
    }
  }

  const codeCandidate = [record.error, record.code, record.statusCode].find(
    (value) =>
      typeof value === "string" && value.trim().length > 0 && !/^\d{3}$/.test(value.trim()),
  );
  const code = typeof codeCandidate === "string" ? codeCandidate.trim() : null;

  return { message, statusCode, code };
}

/** "message (HTTP 400)" when a status is known, else the plain message. */
export function formatStorageErrorForDisplay(info: StorageErrorInfo): string {
  return info.statusCode !== null ? `${info.message} (HTTP ${info.statusCode})` : info.message;
}

/**
 * Normalize a stored object value into a clean path for `createSignedUrl`.
 * Accepts the plain object path plus legacy values (leading slash, a
 * `bucket/` prefix, or a full `.../object/sign|public/<bucket>/...` URL) and
 * returns null for anything that is not a usable private object path.
 */
export function normalizeStorageObjectPath(
  bucket: PrivateImageBucket,
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  let value = raw.trim();
  if (value.length === 0 || value.startsWith("pending/")) return null;

  if (/^https?:\/\//i.test(value)) {
    const urlPattern = new RegExp(
      `/storage/v1/object/(?:sign|public|authenticated)/${bucket}/([^?#]+)`,
    );
    const match = urlPattern.exec(value);
    if (!match || !match[1]) return null;
    try {
      value = decodeURIComponent(match[1]);
    } catch {
      value = match[1];
    }
  }

  value = value.replace(/^\/+/, "");
  const prefix = `${bucket}/`;
  if (value.toLowerCase().startsWith(prefix)) value = value.slice(prefix.length);
  value = value.replace(/^\/+/, "").trim();
  if (value.length === 0 || value.startsWith("pending/")) return null;
  if (value.includes("..")) return null;
  return value;
}

const IMAGE_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  gif: "image/gif",
  bmp: "image/bmp",
};

const IMAGE_EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heic",
};

/**
 * Best MIME for a picked image: the picker's own value when present, else
 * inferred from the file name (Android sometimes omits `mimeType`, which used
 * to mislabel PNG/HEIC picks as image/jpeg and break Android image loading).
 */
export function inferImageMimeType(input: {
  mimeType?: string | null;
  fileName?: string | null;
}): string | null {
  const provided = input.mimeType?.trim().toLowerCase();
  if (provided && provided.length > 0 && provided !== "application/octet-stream") {
    return provided === "image/jpg" ? "image/jpeg" : provided;
  }
  const name = input.fileName?.trim().toLowerCase() ?? "";
  const match = /\.([a-z0-9]+)$/.exec(name);
  const extension = match?.[1];
  if (extension && IMAGE_MIME_BY_EXTENSION[extension]) return IMAGE_MIME_BY_EXTENSION[extension];
  return null;
}

/** File extension matching a validated image MIME (falls back to "jpg"). */
export function getImageExtensionForMime(mimeType: string | null | undefined): string {
  const normalized = (mimeType ?? "").trim().toLowerCase();
  return IMAGE_EXTENSION_BY_MIME[normalized] ?? "jpg";
}

const MAX_SHORT_IMAGE_REASON_LENGTH = 60;
const DEFAULT_SHORT_IMAGE_REASON = "Couldn't load this photo.";

/**
 * Short, display-safe reason for a failed private image (v1.5.3).
 * `expo-image` reports decode failures as "Failed to load image from url:
 * https://…?token=…"; compact tiles and ProfileAvatar show a short caption
 * instead of a signed URL, and storage errors ("Object not found (HTTP 404)")
 * pass through (clipped). Pure — safe to run with Node.
 */
export function getShortImageErrorReason(message: string | null | undefined): string {
  const raw = (message ?? "").replace(/\s+/g, " ").trim();
  if (raw.length === 0) return DEFAULT_SHORT_IMAGE_REASON;
  if (/^failed to load image/i.test(raw) || /^https?:\/\//i.test(raw)) {
    return "The image couldn't be decoded.";
  }
  const withoutUrls = raw.replace(/https?:\/\/\S+/gi, "").replace(/\s+/g, " ").trim();
  if (withoutUrls.length === 0) return DEFAULT_SHORT_IMAGE_REASON;
  return withoutUrls.length > MAX_SHORT_IMAGE_REASON_LENGTH
    ? `${withoutUrls.slice(0, MAX_SHORT_IMAGE_REASON_LENGTH - 1).trimEnd()}…`
    : withoutUrls;
}
