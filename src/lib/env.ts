/**
 * Public Supabase credentials read from Expo public env vars.
 * Set these in `.env` (see `.env.example`); Expo inlines `EXPO_PUBLIC_*` at build time,
 * so they must be referenced with literal `process.env.EXPO_PUBLIC_...` access.
 */
function requireEnv(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env and fill in your Supabase credentials.`,
    );
  }
  return value;
}

export const supabaseUrl: string = requireEnv(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  "EXPO_PUBLIC_SUPABASE_URL",
);

export const supabaseAnonKey: string = requireEnv(
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  "EXPO_PUBLIC_SUPABASE_ANON_KEY",
);
