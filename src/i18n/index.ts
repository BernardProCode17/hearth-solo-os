import { Platform } from "react-native";
import * as Localization from "expo-localization";

import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  LEGACY_LANGUAGE_STORAGE_KEY,
  getLanguageOption,
  isLanguageCode,
  matchLanguageCode,
  normalizeLanguageCode,
  translate,
  type LanguageCode,
  type LanguageOption,
  type TranslationDictionary,
  type TranslationKey,
} from "./core";

/**
 * Lightweight i18n foundation (v1.11.0) — a typed flat dictionary per language
 * plus a tiny `translate()` helper (no i18next dependency, works on Android +
 * web). English is the source of truth: any missing key in another language
 * falls back to English at runtime and the dictionary type makes a missing
 * language file a compile-time error. The pure core lives in `./core`.
 */

export {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  LEGACY_LANGUAGE_STORAGE_KEY,
  getLanguageOption,
  isLanguageCode,
  matchLanguageCode,
  normalizeLanguageCode,
  translate,
};
export type { LanguageCode, LanguageOption, TranslationDictionary, TranslationKey };

/**
 * Device/system language on first launch: `expo-localization` on native,
 * `navigator.language` / `Intl` on web. Falls back to English on anything
 * unsupported or on error — never throws.
 */
export function detectDeviceLanguage(): LanguageCode {
  try {
    if (Platform.OS === "web") {
      if (typeof navigator !== "undefined" && typeof navigator.language === "string") {
        const match = matchLanguageCode(navigator.language);
        if (match) return match;
      }
      if (typeof Intl !== "undefined" && typeof Intl.DateTimeFormat === "function") {
        const locale = Intl.DateTimeFormat().resolvedOptions().locale;
        const match = matchLanguageCode(locale);
        if (match) return match;
      }
      return DEFAULT_LANGUAGE;
    }
    const locales = Localization.getLocales();
    for (const locale of locales) {
      const match =
        matchLanguageCode(locale.languageTag) ?? matchLanguageCode(locale.languageCode ?? undefined);
      if (match) return match;
    }
    return DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}
