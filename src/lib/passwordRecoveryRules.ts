/**
 * Pure rules for account recovery (v1.5 UI 3): parse Supabase recovery deep
 * links, validate the new password, and map auth errors to calm user-facing
 * messages. Zero runtime dependencies so the logic can be executed with Node.
 */

export interface RecoveryLinkParams {
  accessToken: string | null;
  refreshToken: string | null;
  code: string | null;
  type: string | null;
  errorDescription: string | null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

/**
 * Extract recovery params from a redirect URL. Supports the implicit hash
 * fragment (`keepwell://reset-password#access_token=…&refresh_token=…&type=recovery`)
 * and the PKCE query string (`keepwell://reset-password?code=…`).
 */
export function parseRecoveryUrl(url: string | null | undefined): RecoveryLinkParams {
  const empty: RecoveryLinkParams = {
    accessToken: null,
    refreshToken: null,
    code: null,
    type: null,
    errorDescription: null,
  };
  if (!url) return empty;

  const hashIndex = url.indexOf("#");
  const queryIndex = url.indexOf("?");
  const segments: string[] = [];
  if (queryIndex >= 0) {
    segments.push(url.slice(queryIndex + 1, hashIndex > queryIndex ? hashIndex : undefined));
  }
  if (hashIndex >= 0) {
    segments.push(url.slice(hashIndex + 1));
  }

  const params = new Map<string, string>();
  for (const segment of segments) {
    for (const pair of segment.split("&")) {
      if (pair.length === 0) continue;
      const [rawKey, ...rest] = pair.split("=");
      const key = safeDecode(rawKey ?? "");
      if (key.length === 0) continue;
      params.set(key, safeDecode(rest.join("=")));
    }
  }

  return {
    accessToken: params.get("access_token") ?? null,
    refreshToken: params.get("refresh_token") ?? null,
    code: params.get("code") ?? null,
    type: params.get("type") ?? null,
    errorDescription: params.get("error_description") ?? null,
  };
}

export const MIN_NEW_PASSWORD_LENGTH = 6;

export type NewPasswordValidation = { ok: true } | { ok: false; error: string };

/** Validate the "Set new password" form (length + confirmation match). */
export function validateNewPassword(password: string, confirm: string): NewPasswordValidation {
  if (password.length < MIN_NEW_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_NEW_PASSWORD_LENGTH} characters.`,
    };
  }
  if (password !== confirm) {
    return { ok: false, error: "Passwords don't match yet." };
  }
  return { ok: true };
}

/**
 * Calm, user-facing auth error copy — maps common Supabase auth messages and
 * never surfaces raw stack traces or overly long technical strings.
 */
export function getFriendlyAuthError(message: string | null | undefined): string {
  const raw = (message ?? "").trim();
  const lower = raw.toLowerCase();
  if (lower.length === 0) return "Something went wrong. Please try again.";

  if (lower.includes("invalid login credentials")) {
    return "That email or password doesn't look right. Try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Confirm your email first — check your inbox for the link.";
  }
  if (lower.includes("already registered") || lower.includes("already exists")) {
    return "An account with that email already exists — try signing in instead.";
  }
  if (lower.includes("session missing") || lower.includes("not authenticated")) {
    return "Your reset link expired. Request a new one from Sign in.";
  }
  if (lower.includes("expired") || lower.includes("invalid token") || lower.includes("otp")) {
    return "That reset link has expired or was already used. Request a new one.";
  }
  if (lower.includes("should be different") || lower.includes("same password")) {
    return "Choose a password that's different from your old one.";
  }
  if (lower.includes("at least") && lower.includes("character")) {
    return `Password must be at least ${MIN_NEW_PASSWORD_LENGTH} characters.`;
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts — wait a minute and try again.";
  }
  if (lower.includes("email") && (lower.includes("invalid") || lower.includes("valid"))) {
    return "Enter a valid email address.";
  }
  if (lower.includes("network") || lower.includes("fetch") || lower.includes("timeout")) {
    return "Couldn't reach Keepwell OS. Check your connection and try again.";
  }
  if (raw.length > 140) return "Something went wrong. Please try again.";
  return raw;
}
