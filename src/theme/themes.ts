/**
 * Light-mode theme palettes (v1.10.0, App settings).
 *
 * Four palettes: the original Warm Linen + Sage default (`linen`) plus three
 * light themes that each tone the colour and contrast down a little further
 * (`soft_linen`, `muted_sage`, `paper`). Every palette stays WCAG AA for text
 * (>= 4.5:1 on canvas / surface) and for white text on the sage button
 * (asserted by the Node theme checks).
 *
 * Keep these values in sync with the `:root` defaults in global.css (Linen)
 * and with src/theme/tokens.ts (static fallback used before the provider
 * mounts). Pure data + helpers only — zero runtime dependencies so this file
 * can be executed directly with Node.
 */

export const THEME_IDS = ["linen", "soft_linen", "muted_sage", "paper"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME_ID: ThemeId = "linen";

/** AsyncStorage key for the device theme (instant boot, applies pre-login). */
export const THEME_STORAGE_KEY = "hearth:theme:v1";

export interface ThemeColors {
  canvas: string;
  surface: string;
  surfaceSecondary: string;
  hairline: string;
  border: string;
  borderStrong: string;
  sage: string;
  sageSoft: string;
  primary: string;
  primarySoft: string;
  textPrimary: string;
  textSecondary: string;
  success: string;
  warning: string;
  error: string;
  successSoft: string;
  warningSoft: string;
  errorSoft: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  /** Short name shown in App settings. */
  label: string;
  /** "Light 1/2/3" style step label (null for the default). */
  stepLabel: string | null;
  description: string;
  colors: ThemeColors;
}

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  linen: {
    id: "linen",
    label: "Linen",
    stepLabel: null,
    description: "The original Warm Linen + Sage.",
    colors: {
      canvas: "#F7F5F2",
      surface: "#FFFFFF",
      surfaceSecondary: "#F7F5F2",
      hairline: "#E8E3DA",
      border: "#E8E3DA",
      borderStrong: "#D6CFC4",
      sage: "#3B5F4E",
      sageSoft: "#EBF1EE",
      primary: "#3B5F4E",
      primarySoft: "#EBF1EE",
      textPrimary: "#1F2421",
      textSecondary: "#6E6A63",
      success: "#2F6F4E",
      warning: "#9A560A",
      error: "#B42318",
      successSoft: "#EAF2EE",
      warningSoft: "#F8EFE1",
      errorSoft: "#F9E9E7",
    },
  },
  soft_linen: {
    id: "soft_linen",
    label: "Soft Linen",
    stepLabel: "Light 1",
    description: "A touch warmer and quieter than Linen.",
    colors: {
      canvas: "#F8F6F3",
      surface: "#FFFFFF",
      surfaceSecondary: "#F8F6F3",
      hairline: "#EBE6DF",
      border: "#EBE6DF",
      borderStrong: "#DCD6CC",
      sage: "#456353",
      sageSoft: "#EEF2EF",
      primary: "#456353",
      primarySoft: "#EEF2EF",
      textPrimary: "#252A27",
      textSecondary: "#6C6861",
      success: "#356E52",
      warning: "#935510",
      error: "#AC2A20",
      successSoft: "#ECF2EF",
      warningSoft: "#F8F0E4",
      errorSoft: "#F8ECEA",
    },
  },
  muted_sage: {
    id: "muted_sage",
    label: "Muted Sage",
    stepLabel: "Light 2",
    description: "Calmer sage with softer borders and tints.",
    colors: {
      canvas: "#F6F5F3",
      surface: "#FEFEFE",
      surfaceSecondary: "#F6F5F3",
      hairline: "#E7E5DF",
      border: "#E7E5DF",
      borderStrong: "#D8D5CD",
      sage: "#4C6759",
      sageSoft: "#EFF2F0",
      primary: "#4C6759",
      primarySoft: "#EFF2F0",
      textPrimary: "#282D2A",
      textSecondary: "#6A6862",
      success: "#3A6E55",
      warning: "#8F5713",
      error: "#A52E25",
      successSoft: "#EDF3F0",
      warningSoft: "#F7F1E6",
      errorSoft: "#F7EEEC",
    },
  },
  paper: {
    id: "paper",
    label: "Paper",
    stepLabel: "Light 3",
    description: "The quietest light — near-neutral with a hint of sage.",
    colors: {
      canvas: "#F5F4F1",
      surface: "#FDFDFC",
      surfaceSecondary: "#F5F4F1",
      hairline: "#E3E2DC",
      border: "#E3E2DC",
      borderStrong: "#D4D3CB",
      sage: "#52695E",
      sageSoft: "#F0F2F1",
      primary: "#52695E",
      primarySoft: "#F0F2F1",
      textPrimary: "#2D3230",
      textSecondary: "#676761",
      success: "#406E58",
      warning: "#8A5917",
      error: "#9E332B",
      successSoft: "#EEF3F1",
      warningSoft: "#F6F1E8",
      errorSoft: "#F6EFEE",
    },
  },
};

export const THEME_OPTIONS: ThemeDefinition[] = THEME_IDS.map((id) => THEMES[id]);

/** Normalize any stored / remote value to a known ThemeId (falls back to Linen). */
export function normalizeThemeId(value: unknown): ThemeId {
  if (typeof value !== "string") return DEFAULT_THEME_ID;
  const normalized = value.trim().toLowerCase();
  return (THEME_IDS as readonly string[]).includes(normalized)
    ? (normalized as ThemeId)
    : DEFAULT_THEME_ID;
}

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}

export function getTheme(themeId: unknown): ThemeDefinition {
  return THEMES[normalizeThemeId(themeId)];
}

/** `#RRGGBB` -> "r g b" (the CSS-variable triplet format NativeWind resolves). */
export function hexToRgbTriplet(hex: string): string {
  const cleaned = hex.trim().replace(/^#/, "");
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((char) => `${char}${char}`)
          .join("")
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error(`Invalid hex colour: ${hex}`);
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

/** CSS variable name for a palette colour key (`textPrimary` -> `--color-text-primary`). */
export function getThemeCssVarName(key: keyof ThemeColors): string {
  const kebab = key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  return `--color-${kebab}`;
}

/** NativeWind `vars()` payload for a palette (space-separated RGB triplets). */
export function getThemeVars(themeId: unknown): Record<string, string> {
  const { colors } = getTheme(themeId);
  const vars: Record<string, string> = {};
  for (const key of Object.keys(colors) as (keyof ThemeColors)[]) {
    vars[getThemeCssVarName(key)] = hexToRgbTriplet(colors[key]);
  }
  return vars;
}

function relativeLuminance(hex: string): number {
  const channels = hexToRgbTriplet(hex)
    .split(" ")
    .map((part) => Number(part) / 255);
  const channel = (value: number | undefined) => {
    const normalized = value ?? 0;
    return normalized <= 0.03928
      ? normalized / 12.92
      : Math.pow((normalized + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * channel(channels[0]) + 0.7152 * channel(channels[1]) + 0.0722 * channel(channels[2])
  );
}

/** WCAG contrast ratio between two hex colours (1–21). */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Minimum contrast ratios asserted for every palette (Node checks). */
export const THEME_MIN_CONTRAST = {
  /** Body / secondary text on canvas and surface. */
  text: 4.5,
  /** White button label on the sage primary fill. */
  whiteOnSage: 4.5,
  /** Sage / warning / error / success text on their soft tints. */
  toneOnSoft: 4.5,
} as const;
