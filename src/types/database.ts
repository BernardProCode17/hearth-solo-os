import type { TableContracts } from "@/types/contracts";

/**
 * Supabase/PostgREST generic table shape.
 * `Row`/`Insert`/`Update` are normalized with mapped types so interface-based
 * contracts still satisfy PostgREST's `Record<string, unknown>` constraints.
 */
type TableDef<T extends { Row: unknown; Insert: unknown; Update: unknown }> = {
  Row: { [K in keyof T["Row"]]: T["Row"][K] };
  Insert: { [K in keyof T["Insert"]]: T["Insert"][K] };
  Update: { [K in keyof T["Update"]]: T["Update"][K] };
  Relationships: [];
};

/**
 * `Database` type consumed by `createClient<Database>` in `@/lib/supabase`.
 * Hand-written to mirror `supabase/migrations/001_initial_schema.sql` via `src/types/contracts.ts`.
 */
export interface Database {
  public: {
    Tables: { [K in keyof TableContracts]: TableDef<TableContracts[K]> };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
