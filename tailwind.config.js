/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Hearth "Linen + Sage" tokens - keep in sync with src/theme/tokens.ts
        canvas: "#F7F5F2",
        sage: "#3B5F4E",
        "sage-soft": "#EBF1EE",
        hairline: "#E8E3DA",
        primary: "#3B5F4E",
        "primary-soft": "#EBF1EE",
        success: "#2F6F4E",
        warning: "#B4690E",
        error: "#B42318",
        "success-soft": "#EAF2EE",
        "warning-soft": "#F8EFE1",
        "error-soft": "#F9E9E7",
        surface: "#FFFFFF",
        "surface-secondary": "#F7F5F2",
        border: "#E8E3DA",
        "border-strong": "#D6CFC4",
        "text-primary": "#1F2421",
        "text-secondary": "#6E6A63",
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
