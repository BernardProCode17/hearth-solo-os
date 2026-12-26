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
import { Platform } from "react-native";

import {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_STORAGE_KEY,
  LEGACY_THEME_STORAGE_KEY,
  getTheme,
  getThemeVars,
  normalizeThemeId,
  type ThemeColors,
  type ThemeDefinition,
  type ThemeId,
} from "@/theme/themes";

/**
 * Light-mode theme provider (v1.10.0, App settings).
 *
 * The device preference lives in AsyncStorage (`keepwell:theme:v1`, with a one-time fallback read of the legacy `hearth:theme:v1`) so it loads
 * before sign-in and applies instantly. NativeWind consumes the palette through
 * CSS variables: the root layout applies `vars(getThemeVars(themeId))` to its
 * wrapper View, and on web the same variables are mirrored onto
 * `document.documentElement` so body / overscroll match the canvas.
 *
 * Account mirroring (`home_profile.theme`) is handled by `ThemeProfileSync`
 * inside the signed-in providers, which calls `adoptProfileTheme` when this
 * device has no saved preference yet and pushes device changes to the profile.
 */

export interface ThemeContextValue {
  themeId: ThemeId;
  theme: ThemeDefinition;
  /** Active palette for JS consumers (icon colors, spinners, StatusBar). */
  colors: ThemeColors;
  /** True once the AsyncStorage preference has been read. */
  hydrated: boolean;
  /** True when this device has a saved theme preference. */
  hasDevicePreference: boolean;
  /** Choose a theme: applies instantly and persists on the device. */
  setTheme: (themeId: ThemeId) => void;
  /** Adopt a profile theme only when this device has no saved preference. */
  adoptProfileTheme: (themeId: unknown) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function applyWebVariables(themeId: ThemeId): void {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const vars = getThemeVars(themeId);
  const rootStyle = document.documentElement.style;
  for (const [name, value] of Object.entries(vars)) {
    rootStyle.setProperty(name, value);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>(DEFAULT_THEME_ID);
  const [hydrated, setHydrated] = useState(false);
  const [hasDevicePreference, setHasDevicePreference] = useState(false);
  const hydratedRef = useRef(false);
  hydratedRef.current = hydrated;
  const hasDevicePreferenceRef = useRef(false);
  hasDevicePreferenceRef.current = hasDevicePreference;

  // Load the saved device preference once on mount.
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then(async (raw) => {
        if (!active) return;
        let value = raw;
        if (!value) {
          // v1.12.0 rename: read the legacy Hearth key once and migrate it.
          const legacy = await AsyncStorage.getItem(LEGACY_THEME_STORAGE_KEY);
          if (legacy) {
            value = legacy;
            void AsyncStorage.setItem(THEME_STORAGE_KEY, legacy).catch(() => undefined);
            void AsyncStorage.removeItem(LEGACY_THEME_STORAGE_KEY).catch(() => undefined);
          }
        }
        if (!active) return;
        if (value) {
          setThemeId(normalizeThemeId(value));
          setHasDevicePreference(true);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Web: keep :root CSS variables in sync for html/body + overscroll.
  useEffect(() => {
    applyWebVariables(themeId);
  }, [themeId]);

  const setTheme = useCallback((next: ThemeId) => {
    const normalized = normalizeThemeId(next);
    setThemeId(normalized);
    setHasDevicePreference(true);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, normalized).catch(() => undefined);
  }, []);

  const adoptProfileTheme = useCallback((remote: unknown) => {
    if (!hydratedRef.current || hasDevicePreferenceRef.current) return;
    const normalized = normalizeThemeId(remote);
    setThemeId(normalized);
    setHasDevicePreference(true);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, normalized).catch(() => undefined);
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const theme = getTheme(themeId);
    return {
      themeId: theme.id,
      theme,
      colors: theme.colors,
      hydrated,
      hasDevicePreference,
      setTheme,
      adoptProfileTheme,
    };
  }, [themeId, hydrated, hasDevicePreference, setTheme, adoptProfileTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside a ThemeProvider.");
  }
  return context;
}

/**
 * Active theme palette for JS color consumers (Ionicons, ActivityIndicator,
 * RefreshControl, StatusBar, Stack backgrounds). Components that only use
 * NativeWind classes do not need this — CSS variables handle them.
 */
export function useThemeColors(): ThemeColors {
  return useTheme().colors;
}

/** Palette without a provider (pre-mount fallback / non-React helpers). */
export function getFallbackThemeColors(): ThemeColors {
  return THEMES[DEFAULT_THEME_ID].colors;
}
