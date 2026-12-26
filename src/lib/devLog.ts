/**
 * Dev-only diagnostics (v1.14.1): one `console.warn` gate so release builds
 * stay silent (the production bundle ships no logging). Used where a real
 * failure reason is needed while developing — e.g. a picked Android file that
 * could not be read — instead of swallowing it behind a generic banner.
 */
export function devLog(message: string, ...details: unknown[]): void {
  if (!__DEV__) return;
  console.warn(`[Keepwell] ${message}`, ...details);
}

/** Short, readable message from an unknown thrown value (never throws). */
export function getErrorDetail(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message.trim();
  }
  const text = String(error ?? "").trim();
  return text.length > 0 ? text : "Unknown error";
}
