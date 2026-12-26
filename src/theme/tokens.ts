import type { TextStyle } from "react-native";

import { THEMES } from "@/theme/themes";

/** Keepwell OS design tokens — Stitch "Linen + Sage" system (v1.5 UI).
 *
 *  v1.10.0: the palette is the Linen default from src/theme/themes.ts. Live
 *  theming flows through CSS variables (NativeWind classes) and the
 *  `useThemeColors()` hook (JS color consumers) — `keepwellTokens.colors` stays
 *  the static fallback for pre-provider surfaces such as the splash screen.
 */
export const keepwellTokens = {
  font: "Inter",
  currency: "CAD",
  fonts: {
    regular: "Inter_400Regular",
    medium: "Inter_500Medium",
    semibold: "Inter_600SemiBold",
    bold: "Inter_700Bold",
  },
  colors: THEMES.linen.colors,
} as const;

/** Tabular numerals for money & countdown values (spread into Text style). */
export const tabularNums: TextStyle = { fontVariant: ["tabular-nums"] };

export type KeepwellTokens = typeof keepwellTokens;

export type KeepwellColor = (typeof keepwellTokens.colors)[keyof typeof keepwellTokens.colors];

