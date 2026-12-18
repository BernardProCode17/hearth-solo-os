/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Hearth utilitarian tokens - keep in sync with src/theme/tokens.ts
        primary: "#2563EB",
        "primary-soft": "#EFF6FF",
        success: "#16A34A",
        warning: "#D97706",
        error: "#DC2626",
        surface: "#FFFFFF",
        "surface-secondary": "#F8FAFC",
        border: "#E2E8F0",
        "border-strong": "#CBD5E1",
        "text-primary": "#0F172A",
        "text-secondary": "#475569",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        // Weight-specific Inter families loaded in app/_layout.tsx via @expo-google-fonts/inter.
        // Keep in sync with src/theme/tokens.ts (hearthTokens.fonts).
        "inter-regular": ["Inter_400Regular"],
        "inter-medium": ["Inter_500Medium"],
        "inter-semibold": ["Inter_600SemiBold"],
        "inter-bold": ["Inter_700Bold"],
      },
    },
  },
  plugins: [],
};
