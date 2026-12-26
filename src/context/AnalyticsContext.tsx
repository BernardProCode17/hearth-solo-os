import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePathname } from "expo-router";
import { PostHog, PostHogProvider } from "posthog-react-native";

import {
  buildPostHogOptions,
  isAnalyticsConfigured,
  registerAnalyticsClient,
  setAnalyticsOptIn,
  setAnalyticsTrackingEnabled,
  trackAppOpened,
  trackScreenView,
} from "@/lib/analytics";
import {
  ANALYTICS_STORAGE_KEY,
  DEFAULT_ANALYTICS_ENABLED,
  LEGACY_ANALYTICS_STORAGE_KEY,
  parseAnalyticsPreference,
  serializeAnalyticsPreference,
} from "@/lib/analyticsRules";
import { posthogApiKey } from "@/lib/env";

/**
 * Product analytics provider (v1.14.0).
 *
 * Opt-out model: anonymous, PII-free PostHog events are on by default and the
 * Settings -> App settings toggle turns them off (nothing is sent while off;
 * the preference persists on the device in `keepwell:analytics:v1`, with a
 * one-time legacy `hearth:analytics:v1` fallback read).
 *
 * When no `EXPO_PUBLIC_POSTHOG_API_KEY` is present in the build (or in dev /
 * when the SDK fails to initialize) no client is created, nothing is captured,
 * and the Settings toggle shows an honest "not configured in this build" note.
 * The provider renders a `flex: 1` PostHog wrapper View only when a client
 * exists, so layout is unchanged.
 */

export interface AnalyticsContextValue {
  /** True when anonymous analytics are allowed (opt-out, default ON). */
  enabled: boolean;
  /** False until the device preference has been read. */
  hydrated: boolean;
  /** True when EXPO_PUBLIC_POSTHOG_API_KEY is present in this build. */
  configured: boolean;
  /** Toggle analytics on/off (persists on the device; nothing is sent while off). */
  setEnabled: (next: boolean) => void;
}

const AnalyticsContext = createContext<AnalyticsContextValue | undefined>(undefined);

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const configured = isAnalyticsConfigured();
  const [enabled, setEnabledState] = useState(DEFAULT_ANALYTICS_ENABLED);
  const [hydrated, setHydrated] = useState(false);
  const enabledRef = useRef(DEFAULT_ANALYTICS_ENABLED);
  const openedRef = useRef(false);

  // One anonymous client per launch (only when a project key exists).
  const client = useMemo<PostHog | null>(() => {
    if (!configured) return null;
    try {
      return new PostHog(posthogApiKey, buildPostHogOptions(DEFAULT_ANALYTICS_ENABLED));
    } catch {
      return null;
    }
  }, [configured]);

  // Read the device opt-out preference once (legacy hearth:* fallback).
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(ANALYTICS_STORAGE_KEY)
      .then(async (stored) => {
        if (!active) return;
        let value = stored;
        if (!value) {
          const legacy = await AsyncStorage.getItem(LEGACY_ANALYTICS_STORAGE_KEY);
          if (legacy) {
            value = legacy;
            void AsyncStorage.setItem(ANALYTICS_STORAGE_KEY, legacy).catch(() => undefined);
            void AsyncStorage.removeItem(LEGACY_ANALYTICS_STORAGE_KEY).catch(() => undefined);
          }
        }
        if (!active) return;
        const next = parseAnalyticsPreference(value);
        enabledRef.current = next;
        setAnalyticsTrackingEnabled(next);
        setEnabledState(next);
        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        setAnalyticsTrackingEnabled(enabledRef.current);
        setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Register the client with the analytics runtime.
  useEffect(() => {
    registerAnalyticsClient(client);
    return () => registerAnalyticsClient(null);
  }, [client]);

  // Keep the SDK + capture gate in sync with the toggle.
  useEffect(() => {
    if (!hydrated) return;
    enabledRef.current = enabled;
    setAnalyticsTrackingEnabled(enabled);
    void setAnalyticsOptIn(enabled);
  }, [enabled, hydrated]);

  // One app_opened event per launch (only once hydrated + enabled).
  useEffect(() => {
    if (!hydrated || !enabled || openedRef.current) return;
    openedRef.current = true;
    trackAppOpened();
  }, [hydrated, enabled]);

  const setEnabled = useCallback((next: boolean) => {
    enabledRef.current = next;
    setAnalyticsTrackingEnabled(next);
    setEnabledState(next);
    void setAnalyticsOptIn(next);
    void AsyncStorage.setItem(ANALYTICS_STORAGE_KEY, serializeAnalyticsPreference(next)).catch(
      () => undefined,
    );
    if (!next) {
      void AsyncStorage.removeItem(LEGACY_ANALYTICS_STORAGE_KEY).catch(() => undefined);
    }
  }, []);

  const value = useMemo<AnalyticsContextValue>(
    () => ({ enabled, hydrated, configured, setEnabled }),
    [enabled, hydrated, configured, setEnabled],
  );

  return (
    <AnalyticsContext.Provider value={value}>
      {client ? (
        <PostHogProvider client={client} autocapture={false}>
          {children}
        </PostHogProvider>
      ) : (
        children
      )}
    </AnalyticsContext.Provider>
  );
}

export function useAnalytics(): AnalyticsContextValue {
  const context = useContext(AnalyticsContext);
  if (!context) {
    throw new Error("useAnalytics must be used within an AnalyticsProvider.");
  }
  return context;
}

/**
 * Sends one PII-free `screen_viewed` event per route change (pathname only —
 * no query params, no PII). Render once inside the router tree.
 */
export function AnalyticsScreenTracker() {
  const pathname = usePathname();
  const { hydrated, enabled } = useAnalytics();

  useEffect(() => {
    if (!hydrated || !enabled) return;
    trackScreenView(pathname);
  }, [hydrated, enabled, pathname]);

  return null;
}
