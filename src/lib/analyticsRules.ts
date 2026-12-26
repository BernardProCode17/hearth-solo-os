/**
 * Pure rules for privacy-first, PII-free product analytics (v1.14.0, PostHog).
 * Zero runtime dependencies so it can be verified with Node.
 *
 * Privacy model:
 * - Opt-out: analytics are ON by default and the Settings toggle turns them
 *   off (nothing is sent while off).
 * - PII-free: only allowlisted event names with enum-like properties leave the
 *   device. Free text, emails, names, notes, task content, and documents can
 *   never be captured. `identify()` is never called; PostHog runs with
 *   `personProfiles: "never"` (anonymous install id only), no autocapture, no
 *   session replay, and no app-lifecycle events.
 */

/** AsyncStorage key for the device opt-out preference (current + legacy). */
export const ANALYTICS_STORAGE_KEY = "keepwell:analytics:v1";
/** Pre-rename (Hearth) key - read once as a fallback, then migrated. */
export const LEGACY_ANALYTICS_STORAGE_KEY = "hearth:analytics:v1";

/** Opt-out model: analytics are enabled unless the user turns them off. */
export const DEFAULT_ANALYTICS_ENABLED = true;

export function parseAnalyticsPreference(raw: string | null | undefined): boolean {
  if (raw === "false") return false;
  if (raw === "true") return true;
  return DEFAULT_ANALYTICS_ENABLED;
}

export function serializeAnalyticsPreference(enabled: boolean): string {
  return enabled ? "true" : "false";
}

/** Allowlisted PII-free event names (snake_case, stable forever). */
export const ANALYTICS_EVENTS = {
  appOpened: "app_opened",
  screenViewed: "screen_viewed",
  signInCompleted: "sign_in_completed",
  signUpCompleted: "sign_up_completed",
  onboardingCompleted: "onboarding_completed",
  accountDeleted: "account_deleted",
  dataExported: "data_exported",
  feedbackSubmitted: "feedback_submitted",
} as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

/**
 * Allowed custom property keys per event. Every value must be enum-like
 * (short string / number / boolean) — there is no free-text property anywhere.
 */
export const ANALYTICS_EVENT_PROPERTY_KEYS: Record<AnalyticsEventName, readonly string[]> = {
  [ANALYTICS_EVENTS.appOpened]: ["platform"],
  [ANALYTICS_EVENTS.screenViewed]: ["screen"],
  [ANALYTICS_EVENTS.signInCompleted]: ["method"],
  [ANALYTICS_EVENTS.signUpCompleted]: ["method"],
  [ANALYTICS_EVENTS.onboardingCompleted]: ["replay"],
  [ANALYTICS_EVENTS.accountDeleted]: [],
  [ANALYTICS_EVENTS.dataExported]: ["format"],
  [ANALYTICS_EVENTS.feedbackSubmitted]: ["category"],
};

const MAX_ANALYTICS_STRING_LENGTH = 64;

export function isAnalyticsEventName(value: unknown): value is AnalyticsEventName {
  return (
    typeof value === "string" && (Object.values(ANALYTICS_EVENTS) as string[]).includes(value)
  );
}

/**
 * Normalize a router pathname to a stable screen name: route only, never query
 * params or hashes (e.g. `/legal?doc=privacy` -> `/legal`).
 */
export function normalizeAnalyticsScreen(pathname: string | null | undefined): string {
  const raw = pathname ?? "";
  const withoutQuery = raw.split("?")[0] ?? "";
  const withoutHash = withoutQuery.split("#")[0] ?? "";
  const trimmed = withoutHash.trim();
  if (trimmed.length === 0) return "/";
  return trimmed.slice(0, MAX_ANALYTICS_STRING_LENGTH);
}

export type AnalyticsPropertyValue = string | number | boolean;
export type AnalyticsProperties = Record<string, AnalyticsPropertyValue>;

/**
 * Keep only the event's allowlisted property keys, with primitive enum-like
 * values (clipped strings). Everything else is dropped.
 */
export function sanitizeAnalyticsProperties(
  event: AnalyticsEventName,
  properties?: Record<string, unknown> | null,
): AnalyticsProperties {
  const allowed = ANALYTICS_EVENT_PROPERTY_KEYS[event];
  if (!properties || allowed.length === 0) return {};
  const safe: AnalyticsProperties = {};
  for (const key of allowed) {
    const value = properties[key];
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed.length > 0) safe[key] = trimmed.slice(0, MAX_ANALYTICS_STRING_LENGTH);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      safe[key] = value;
    } else if (typeof value === "boolean") {
      safe[key] = value;
    }
  }
  return safe;
}

export interface AnalyticsEventLike {
  event: string;
  properties?: Record<string, unknown> | null;
}

/** Person-scoped keys that must never leave the device (we never call identify). */
const STRIPPED_PROPERTY_KEYS = ["$set", "$set_once", "$ip"] as const;

/**
 * PostHog `before_send` guard: drop every event that is not on the allowlist
 * and rebuild its properties from PostHog's own `$…` metadata plus the event's
 * allowlisted primitive properties. Person-scoped keys are removed.
 */
export function sanitizeAnalyticsEvent<T extends AnalyticsEventLike>(event: T): T | null {
  if (!isAnalyticsEventName(event.event)) return null;
  const source = event.properties ?? {};
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (!key.startsWith("$")) continue;
    if ((STRIPPED_PROPERTY_KEYS as readonly string[]).includes(key)) continue;
    next[key] = value;
  }
  const safe = sanitizeAnalyticsProperties(event.event, source);
  for (const [key, value] of Object.entries(safe)) {
    next[key] = value;
  }
  return { ...event, properties: next };
}
