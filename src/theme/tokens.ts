/** Hearth utilitarian design tokens (finalized Stitch UI).
 *  Keep values in sync with PROJECT_SPEC.md design system section.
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
    primary: "#2563EB",
    primarySoft: "#EFF6FF",
    success: "#16A34A",
    warning: "#D97706",
    error: "#DC2626",
    surface: "#FFFFFF",
    surfaceSecondary: "#F8FAFC",
    border: "#E2E8F0",
    borderStrong: "#CBD5E1",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
  },
} as const;

export type HearthTokens = typeof hearthTokens;

export type HearthColor = (typeof hearthTokens.colors)[keyof typeof hearthTokens.colors];

