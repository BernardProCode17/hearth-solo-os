import { supabase } from "@/lib/supabase";
import {
  SUPPORT_TICKET_HISTORY_LIMIT,
  buildSupportTicketInsertRow,
  type SupportTicketMeta,
  type SupportTicketPayload,
} from "@/lib/supportRules";
import type { SupportTicketRow } from "@/types/contracts";

/**
 * Support ticket data access (v1.10.0, Batch 4): inserts into
 * `public.support_tickets` (migration 023) and lists the signed-in user's
 * recent tickets. RLS allows INSERT and SELECT of own rows only.
 */

export async function submitSupportTicket(
  userId: string,
  payload: SupportTicketPayload,
  meta: SupportTicketMeta,
): Promise<SupportTicketRow> {
  const row = buildSupportTicketInsertRow(userId, payload, meta);
  const { data, error } = await supabase.from("support_tickets").insert(row).select("*").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Your support ticket could not be saved. Please try again.");
  return data;
}

export async function listSupportTickets(
  limit: number = SUPPORT_TICKET_HISTORY_LIMIT,
): Promise<SupportTicketRow[]> {
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

function isMissingSupportTableError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : null;
  if (code === "42P01" || code === "PGRST205") return true;
  const message = "message" in error ? (error as { message?: unknown }).message : null;
  return (
    typeof message === "string" &&
    /support_tickets/i.test(message) &&
    /(does not exist|could not find)/i.test(message)
  );
}

export function getSupportTicketErrorMessage(error: unknown): string {
  if (isMissingSupportTableError(error)) {
    return "Support tickets aren't available yet. You can still email support directly.";
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Your support ticket could not be saved. Please try again.";
}
