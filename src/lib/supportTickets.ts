import { supabase } from "@/lib/supabase";
import {
  SUPPORT_TICKET_HISTORY_LIMIT,
  buildSupportTicketInsertRow,
  isResolvedPastAutoClose,
  type SupportTicketMeta,
  type SupportTicketPayload,
} from "@/lib/supportRules";
import type { SupportTicketRow } from "@/types/contracts";

/**
 * Support ticket data access (v1.10.0, Batch 4 -> v1.10.1 polish):
 * - inserts into `public.support_tickets` (migration 023) and lists the
 *   signed-in user's recent tickets (RLS: own rows only).
 * - hybrid resolution (migration 024): the owner can Confirm resolved
 *   (`resolved -> closed` + `user_confirmed_at`) or Reopen (`resolved -> open`,
 *   clears `resolved_at` / `user_confirmed_at`, optional `reopen_note`). The
 *   database trigger + column grants reject any other end-user write, so
 *   `admin_reply` and ticket content stay staff-only.
 * - resolved tickets older than 7 days are closed by a best-effort lazy sweep
 *   when the list loads (an allowed owner transition — no pg_cron needed).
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

/** Confirm resolved: resolved -> closed, stamps user_confirmed_at. */
export async function confirmSupportTicketResolved(ticketId: string): Promise<SupportTicketRow> {
  const { data, error } = await supabase
    .from("support_tickets")
    .update({ status: "closed", user_confirmed_at: new Date().toISOString() })
    .eq("id", ticketId)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("This ticket could not be updated. Please try again.");
  return data;
}

/** Reopen: resolved -> open, clears the resolution fields, optional follow-up note. */
export async function reopenSupportTicket(
  ticketId: string,
  note: string | null,
): Promise<SupportTicketRow> {
  const { data, error } = await supabase
    .from("support_tickets")
    .update({
      status: "open",
      resolved_at: null,
      user_confirmed_at: null,
      reopen_note: note,
    })
    .eq("id", ticketId)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("This ticket could not be reopened. Please try again.");
  return data;
}

/**
 * Lazy 7-day auto-close: close the owner's own resolved tickets past the
 * window (best effort — a failure never blocks listing the tickets).
 */
async function closeStaleResolvedTickets(tickets: SupportTicketRow[]): Promise<void> {
  const stale = tickets.filter(
    (ticket) =>
      ticket.status === "resolved" &&
      isResolvedPastAutoClose(ticket.resolved_at ?? null),
  );
  for (const ticket of stale) {
    const { error } = await supabase
      .from("support_tickets")
      .update({ status: "closed", user_confirmed_at: new Date().toISOString() })
      .eq("id", ticket.id);
    if (error) return;
  }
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
  const rows = data ?? [];
  const hasStaleResolved = rows.some(
    (ticket) =>
      ticket.status === "resolved" &&
      isResolvedPastAutoClose(ticket.resolved_at ?? null),
  );
  if (!hasStaleResolved) return rows;
  await closeStaleResolvedTickets(rows);
  const refreshed = await supabase
    .from("support_tickets")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return refreshed.error ? rows : (refreshed.data ?? rows);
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

function isBlockedTransitionError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : null;
  if (code === "42501" || code === "23514") return true;
  const message = "message" in error ? (error as { message?: unknown }).message : null;
  return typeof message === "string" && /can only be|Only the ticket status|follow-up note/i.test(message);
}

export function getSupportTicketErrorMessage(error: unknown): string {
  if (isMissingSupportTableError(error)) {
    return "Support tickets aren't available yet. You can still email support directly.";
  }
  if (isBlockedTransitionError(error)) {
    return "This ticket can't be changed right now. Refresh and try again.";
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Your support ticket could not be saved. Please try again.";
}

