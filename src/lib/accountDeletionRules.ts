/**
 * Pure rules for in-app account deletion (v1.13.0, Batch B): the typed
 * confirmation word, Edge Function name, AsyncStorage key prefixes cleared
 * after a successful server-side deletion, and the error-code -> honest
 * message mapping. Zero runtime dependencies so it can be verified with Node.
 */

/** Edge Function slug (supabase/functions/delete-account). */
export const DELETE_ACCOUNT_EDGE_FUNCTION = "delete-account";

/** The user must type this exact word to enable the final delete button. */
export const DELETE_ACCOUNT_CONFIRM_WORD = "DELETE";

/**
 * AsyncStorage key prefixes owned by Keepwell OS (current `keepwell:*` keys
 * plus the legacy `hearth:*` keys from before the v1.12.0 rename). The
 * Supabase session lives under `sb-…-auth-token` and is cleared by sign-out,
 * never by this prefix sweep.
 */
export const DELETE_ACCOUNT_LOCAL_KEY_PREFIXES = ["keepwell:", "hearth:"] as const;

/** True when the typed confirmation matches `DELETE` (surrounding spaces ignored). */
export function isDeleteAccountConfirmationValid(input: string): boolean {
  return input.trim() === DELETE_ACCOUNT_CONFIRM_WORD;
}

/** True when an AsyncStorage key belongs to Keepwell OS (current or legacy). */
export function isKeepwellLocalKey(key: string): boolean {
  return DELETE_ACCOUNT_LOCAL_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/** Error codes returned by the delete-account Edge Function (plus client-side ones). */
export const DELETE_ACCOUNT_ERROR_CODES = [
  "unauthenticated",
  "missing_authorization",
  "unauthorized",
  "server_misconfigured",
  "storage_cleanup_failed",
  "delete_user_failed",
  "network_error",
  "unknown",
] as const;

export type DeleteAccountErrorCode = (typeof DELETE_ACCOUNT_ERROR_CODES)[number];

const DELETE_ACCOUNT_ERROR_MESSAGES: Record<DeleteAccountErrorCode, string> = {
  unauthenticated: "Sign in again, then try deleting your account.",
  missing_authorization: "Sign in again, then try deleting your account.",
  unauthorized: "Your session has expired. Sign in again, then try deleting your account.",
  server_misconfigured:
    "Account deletion isn't available right now. Nothing was deleted - please try again later.",
  storage_cleanup_failed:
    "We couldn't remove your uploaded files, so nothing was deleted. Please try again.",
  delete_user_failed:
    "We couldn't finish deleting your account. Nothing was deleted - please try again.",
  network_error: "Couldn't reach Keepwell OS. Check your connection and try again.",
  unknown: "Couldn't delete your account. Nothing was deleted - please try again.",
};

const MAX_FALLBACK_MESSAGE_LENGTH = 160;

/**
 * Map an Edge Function error code to an honest, plain-English message.
 * Known codes always win (they guarantee "nothing was deleted" wording);
 * an unknown code falls back to the server message (clipped) when it is
 * non-empty, otherwise to the generic unknown message.
 */
export function getDeleteAccountErrorMessage(code: unknown, fallback?: string): string {
  if (typeof code === "string" && (DELETE_ACCOUNT_ERROR_CODES as readonly string[]).includes(code)) {
    return DELETE_ACCOUNT_ERROR_MESSAGES[code as DeleteAccountErrorCode];
  }
  const detail = typeof fallback === "string" ? fallback.trim() : "";
  if (detail.length > 0) return detail.slice(0, MAX_FALLBACK_MESSAGE_LENGTH);
  return DELETE_ACCOUNT_ERROR_MESSAGES.unknown;
}
