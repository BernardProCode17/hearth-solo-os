import { en, type TranslationDictionary, type TranslationKey } from "./en";
import { fr } from "./fr";
import { de } from "./de";

/**
 * Pure i18n core (v1.11.0) — dictionaries + `translate()` with zero platform
 * dependencies so it can be verified directly with Node. Device-language
 * detection (expo-localization / navigator) lives in `./index.ts`.
 *
 * Adding a language later:
 *   1. `src/i18n/<code>.ts` exporting `Partial<Record<TranslationKey, string>>`
 *   2. one row in `LANGUAGES` + one entry in `DICTIONARIES`
 *   3. add the prefix to `SUPPORTED_PREFIXES`.
 */

export type LanguageCode = "en" | "fr" | "de";

export const DEFAULT_LANGUAGE: LanguageCode = "en";
export const LANGUAGE_STORAGE_KEY = "keepwell:language:v1";
/** Pre-rename (Hearth) key - read once as a fallback, then migrated to the key above. */
export const LEGACY_LANGUAGE_STORAGE_KEY = "hearth:language:v1";

export interface LanguageOption {
  code: LanguageCode;
  /** English name (used for accessibility + fallback labels). */
  label: string;
  /** Name in the language itself — always shown so users can find their own language. */
  nativeLabel: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English", nativeLabel: "English" },
  // ============================================================
  // PAUSED (v1.11.2) — French and German are being finished; only English is
  // selectable right now. The dictionaries (`fr.ts`, `de.ts`), `LanguageCode`
  // values and the AsyncStorage / `profiles.language_code` plumbing are all
  // intact: re-enable by uncommenting these rows AND their prefixes in
  // `SUPPORTED_PREFIXES` below. Until then any saved `fr`/`de` value is
  // normalised to English (`normalizeLanguageCode`).
  // ============================================================
  // { code: "fr", label: "French", nativeLabel: "Français" },
  // { code: "de", label: "German", nativeLabel: "Deutsch" },
];

const DICTIONARIES: Record<LanguageCode, TranslationDictionary> = { en, fr, de };

/** Supported language prefixes for device-locale matching (v1.11.2: English only while fr/de are paused). */
const SUPPORTED_PREFIXES: LanguageCode[] = [
  "en",
  // "fr",
  // "de",
];

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === "string" && LANGUAGES.some((option) => option.code === value);
}

/**
 * Match a locale string's language prefix to a supported language:
 * `fr-CA` → `fr`, `de_DE` → `de`, `en-US` → `en`, unsupported → null.
 */
export function matchLanguageCode(input: string | null | undefined): LanguageCode | null {
  const raw = (input ?? "").trim().toLowerCase();
  if (raw.length === 0) return null;
  const prefix = raw.split(/[-_]/)[0] ?? "";
  return SUPPORTED_PREFIXES.find((code) => code === prefix) ?? null;
}

/** Normalize any stored/remote value to a supported language (defaults to English). */
export function normalizeLanguageCode(input: unknown): LanguageCode {
  return typeof input === "string" ? (matchLanguageCode(input) ?? DEFAULT_LANGUAGE) : DEFAULT_LANGUAGE;
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGES.find((option) => option.code === code) ?? LANGUAGES[0]!;
}

/**
 * Translate a key with optional `{{param}}` interpolation. Always falls back to
 * English for a missing key, then to the key itself — never throws, never
 * returns undefined.
 */
export function translate(
  language: LanguageCode,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const dictionary = DICTIONARIES[language] ?? en;
  const template = dictionary[key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    const value = params[name];
    return value === undefined || value === null ? "" : String(value);
  });
}

export type { TranslationKey, TranslationDictionary };
