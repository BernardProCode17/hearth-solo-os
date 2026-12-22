import type { TextStyle } from "react-native";

/** Hearth design tokens — Stitch "Linen + Sage" system (v1.5 UI).
 *  Keep values in sync with tailwind.config.js.
 */
export const hearthTokens = {
  font: "Inter",
  currency: "CAD",
  fonts: {
    regular: "Inter_400Regular",
    medium: "Inter_500Medium",
    semibold: "Inter_600SemiBold",
    bold: "Inter_700Bold",
  },
  colors: {
    // Canvas & surfaces (Warm Linen + crisp white cards + hairline borders)
    canvas: "#F7F5F2",
    surface: "#FFFFFF",
    surfaceSecondary: "#F7F5F2",
    hairline: "#E8E3DA",
    border: "#E8E3DA",
    borderStrong: "#D6CFC4",
    // Brand (Deep Forest Sage + soft sage tint)
    sage: "#3B5F4E",
    sageSoft: "#EBF1EE",
    primary: "#3B5F4E",
    primarySoft: "#EBF1EE",
    // Text (Warm Charcoal + muted)
    textPrimary: "#1F2421",
    textSecondary: "#6E6A63",
    // Semantic (subtle dots / calm soft tints)
    success: "#2F6F4E",
    // v1.5.3: >= 4.5:1 on warningSoft #F8EFE1 (4.97:1) and white (5.66:1)
    warning: "#9A560A",
    error: "#B42318",
    successSoft: "#EAF2EE",
    warningSoft: "#F8EFE1",
    errorSoft: "#F9E9E7",
  },
} as const;

/** Tabular numerals for money & countdown values (spread into Text style). */
export const tabularNums: TextStyle = { fontVariant: ["tabular-nums"] };

export type HearthTokens = typeof hearthTokens;

export type HearthColor = (typeof hearthTokens.colors)[keyof typeof hearthTokens.colors];

