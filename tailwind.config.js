/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  // v1.5.3: emits `:root { --css-interop-darkMode: class dark }` on web and
  // `@cssInterop set darkMode class dark` on native, so react-native-css-interop's
  // web color-scheme module no longer throws "Cannot manually set color scheme,
  // as dark mode is type 'media'". No `dark:` utilities are used in the app.
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Hearth "Linen + Sage" tokens (v1.10.0: driven by CSS variables so
        // the App settings light themes switch live). Values live in
        // src/theme/themes.ts + the :root defaults in global.css.
        canvas: "rgb(var(--color-canvas) / <alpha-value>)",
        sage: "rgb(var(--color-sage) / <alpha-value>)",
        "sage-soft": "rgb(var(--color-sage-soft) / <alpha-value>)",
        hairline: "rgb(var(--color-hairline) / <alpha-value>)",
        primary: "rgb(var(--color-primary) / <alpha-value>)",
        "primary-soft": "rgb(var(--color-primary-soft) / <alpha-value>)",
        success: "rgb(var(--color-success) / <alpha-value>)",
        warning: "rgb(var(--color-warning) / <alpha-value>)",
        error: "rgb(var(--color-error) / <alpha-value>)",
        "success-soft": "rgb(var(--color-success-soft) / <alpha-value>)",
        "warning-soft": "rgb(var(--color-warning-soft) / <alpha-value>)",
        "error-soft": "rgb(var(--color-error-soft) / <alpha-value>)",
        surface: "rgb(var(--color-surface) / <alpha-value>)",
        "surface-secondary": "rgb(var(--color-surface-secondary) / <alpha-value>)",
        border: "rgb(var(--color-border) / <alpha-value>)",
        "border-strong": "rgb(var(--color-border-strong) / <alpha-value>)",
        "text-primary": "rgb(var(--color-text-primary) / <alpha-value>)",
        "text-secondary": "rgb(var(--color-text-secondary) / <alpha-value>)",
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
