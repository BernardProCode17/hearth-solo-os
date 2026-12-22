/**
 * Pure upload-byte guards (v1.5.3). On native, expo/fetch answered an
 * unresolvable local file URI with a 404 whose body was the 14-byte text
 * "File not found", and that body was uploaded as the image. Any payload
 * shorter than MIN_UPLOAD_BYTES is treated as unreadable and rejected before
 * it reaches Storage. Zero runtime dependencies so it can be run with Node.
 */

export const MIN_UPLOAD_BYTES = 64;

export interface UploadBytesLimits {
  /** Bucket / client size cap in bytes. */
  maxBytes: number;
  /** byteLength === 0 */
  emptyMessage: string;
  /** 0 < byteLength < MIN_UPLOAD_BYTES (tiny or error-body payload) */
  unreadableMessage: string;
  tooLargeMessage: string;
}

/** User-facing error for an unusable payload, or null when the bytes are acceptable. */
export function getUploadBytesError(
  bytes: ArrayBuffer | Uint8Array,
  limits: UploadBytesLimits,
): string | null {
  const length = bytes.byteLength;
  if (length === 0) return limits.emptyMessage;
  if (length < MIN_UPLOAD_BYTES) return limits.unreadableMessage;
  if (length > limits.maxBytes) return limits.tooLargeMessage;
  return null;
}
