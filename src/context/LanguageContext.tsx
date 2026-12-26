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

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  LEGACY_LANGUAGE_STORAGE_KEY,
  detectDeviceLanguage,
  normalizeLanguageCode,
  translate,
  type LanguageCode,
  type TranslationKey,
} from "@/i18n";

/**
 * Language provider (v1.11.0) — mirrors `ThemeContext`.
 *
 * Boot order:
 * 1. A saved device preference (AsyncStorage `keepwell:language:v1`, with a one-time fallback read of the legacy `hearth:language:v1`) wins — it is
 *    the user's explicit choice from onboarding or Settings and overrides the
 *    system language on every future launch.
 * 2. Otherwise the detected device/system language is used for this launch
 *    (not persisted as a preference, so a profile value can still be adopted).
 * 3. `LanguageProfileSync` adopts `profiles.language_code` when the device has
 *    no explicit preference, and pushes explicit picks to the profile.
 */

export interface LanguageContextValue {
  language: LanguageCode;
  /** True once the AsyncStorage preference has been read. */
  hydrated: boolean;
  /** True when this device has an explicit saved language choice. */
  hasDevicePreference: boolean;
  /** Explicitly choose a language: applies instantly and persists on the device. */
  setLanguage: (code: LanguageCode) => void;
  /** Adopt a profile language only when this device has no explicit choice. */
  adoptProfileLanguage: (remote: unknown) => void;
  /** Translate a key (English fallback for missing translations). */
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => detectDeviceLanguage());
  const [hydrated, setHydrated] = useState(false);
  const [hasDevicePreference, setHasDevicePreference] = useState(false);
  const hydratedRef = useRef(false);
  hydratedRef.current = hydrated;
  const hasDevicePreferenceRef = useRef(false);
  hasDevicePreferenceRef.current = hasDevicePreference;

  // Load the saved device preference once on mount.
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then(async (raw) => {
        if (!active) return;
        let value = raw;
        if (!value) {
          // v1.12.0 rename: read the legacy Hearth key once and migrate it.
          const legacy = await AsyncStorage.getItem(LEGACY_LANGUAGE_STORAGE_KEY);
          if (legacy) {
            value = legacy;
            void AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, legacy).catch(() => undefined);
            void AsyncStorage.removeItem(LEGACY_LANGUAGE_STORAGE_KEY).catch(() => undefined);
          }
        }
        if (!active) return;
        if (value) {
          setLanguageState(normalizeLanguageCode(value));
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

  const setLanguage = useCallback((next: LanguageCode) => {
    const normalized = normalizeLanguageCode(next);
    setLanguageState(normalized);
    setHasDevicePreference(true);
    void AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, normalized).catch(() => undefined);
  }, []);

  const adoptProfileLanguage = useCallback((remote: unknown) => {
    if (!hydratedRef.current || hasDevicePreferenceRef.current) return;
    if (typeof remote !== "string" || remote.trim().length === 0) return;
    const normalized = normalizeLanguageCode(remote);
    if (normalized === DEFAULT_LANGUAGE && remote.trim().toLowerCase() !== DEFAULT_LANGUAGE) {
      // Unsupported value on the profile — leave the detected language alone.
      return;
    }
    setLanguageState(normalized);
    setHasDevicePreference(true);
    void AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, normalized).catch(() => undefined);
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const t = (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(language, key, params);
    return { language, hydrated, hasDevicePreference, setLanguage, adoptProfileLanguage, t };
  }, [language, hydrated, hasDevicePreference, setLanguage, adoptProfileLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used inside a LanguageProvider.");
  }
  return context;
}

/**
 * Convenience hook — `const { t, language } = useI18n();`. Safe outside a
 * provider (falls back to English) so shared components stay testable.
 */
export function useI18n(): Pick<LanguageContextValue, "language" | "t"> {
  const context = useContext(LanguageContext);
  if (!context) {
    return {
      language: DEFAULT_LANGUAGE,
      t: (key, params) => translate(DEFAULT_LANGUAGE, key, params),
    };
  }
  return { language: context.language, t: context.t };
}
