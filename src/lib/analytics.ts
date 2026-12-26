import { Platform } from "react-native";
import type { PostHog, PostHogOptions } from "posthog-react-native";

import {
  ANALYTICS_EVENTS,
  normalizeAnalyticsScreen,
  sanitizeAnalyticsEvent,
  sanitizeAnalyticsProperties,
  type AnalyticsEventName,
} from "@/lib/analyticsRules";
import { posthogApiKey, posthogHost } from "@/lib/env";

/**
 * Runtime side of privacy-first, PII-free product analytics (v1.14.0).
 *
 * - One anonymous PostHog client (no `identify()`), `personProfiles: "never"`.
 * - No autocapture, no session replay, no app-lifecycle events; screens are
 *   tracked manually from the router pathname (route only, no params).
 * - Every event passes the `before_send` allowlist in `analyticsRules`
 *   (`sanitizeAnalyticsEvent`), so free text can never leave the device.
 * - Disabled in dev (`__DEV__`), when no `EXPO_PUBLIC_POSTHOG_API_KEY` is set,
 *   and whenever the user turns the Settings opt-out toggle off.
 * - Analytics must never break the app: every SDK call is wrapped.
 */

export function isAnalyticsConfigured(): boolean {
  return posthogApiKey.length > 0;
}

/** Options for the single PostHog client (see module doc for the privacy model). */
export function buildPostHogOptions(defaultOptIn: boolean): PostHogOptions {
  return {
    host: posthogHost,
    disabled: __DEV__ || !isAnalyticsConfigured(),
    defaultOptIn,
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    personProfiles: "never",
    before_send: sanitizeAnalyticsEvent,
  };
}

let analyticsClient: PostHog | null = null;
let analyticsTrackingEnabled = false;

export function registerAnalyticsClient(client: PostHog | null): void {
  analyticsClient = client;
}

/** Gate every capture on the hydrated opt-out preference. */
export function setAnalyticsTrackingEnabled(enabled: boolean): void {
  analyticsTrackingEnabled = enabled;
}

/** Tell PostHog about the opt-out toggle (persisted inside the SDK too). */
export async function setAnalyticsOptIn(enabled: boolean): Promise<void> {
  if (!analyticsClient) return;
  try {
    if (enabled) await analyticsClient.optIn();
    else await analyticsClient.optOut();
  } catch {
    // Analytics must never break the app.
  }
}

/** Capture one allowlisted, PII-free event. No-op when disabled/unconfigured. */
export function trackEvent(name: AnalyticsEventName, properties?: Record<string, unknown>): void {
  if (!analyticsTrackingEnabled || !analyticsClient) return;
  try {
    analyticsClient.capture(name, sanitizeAnalyticsProperties(name, properties));
  } catch {
    // Analytics must never break the app.
  }
}

export function trackAppOpened(): void {
  trackEvent(ANALYTICS_EVENTS.appOpened, { platform: Platform.OS });
}

export function trackScreenView(pathname: string | null | undefined): void {
  trackEvent(ANALYTICS_EVENTS.screenViewed, { screen: normalizeAnalyticsScreen(pathname) });
}

export function trackSignInCompleted(method: "email" | "google"): void {
  trackEvent(ANALYTICS_EVENTS.signInCompleted, { method });
}

export function trackSignUpCompleted(method: "email" | "google"): void {
  trackEvent(ANALYTICS_EVENTS.signUpCompleted, { method });
}

export function trackOnboardingCompleted(replay: boolean): void {
  trackEvent(ANALYTICS_EVENTS.onboardingCompleted, { replay });
}

export function trackAccountDeleted(): void {
  trackEvent(ANALYTICS_EVENTS.accountDeleted);
}

export function trackDataExported(format: "json" | "pdf" | "csv"): void {
  trackEvent(ANALYTICS_EVENTS.dataExported, { format });
}

export function trackFeedbackSubmitted(category: string): void {
  trackEvent(ANALYTICS_EVENTS.feedbackSubmitted, { category });
}
