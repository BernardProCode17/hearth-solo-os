import { supabase } from "@/lib/supabase";
import {
  SUPPORT_TICKET_HISTORY_LIMIT,
  buildSupportMessageInsertRow,
  buildSupportTicketInsertRow,
  isResolvedPastAutoClose,
  type SupportTicketMeta,
  type SupportTicketPayload,
} from "@/lib/supportRules";
import type {
  SupportTicketMessageRole,
  SupportTicketMessageRow,
  SupportTicketRow,
} from "@/types/contracts";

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

// ------------------------------------------------------------------
// v1.10.2: in-app threaded conversation + Support Inbox (admin)
// ------------------------------------------------------------------

/** Refetch one ticket (owner or admin via RLS). */
export async function getSupportTicket(ticketId: string): Promise<SupportTicketRow> {
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("id", ticketId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("This ticket could not be found.");
  return data;
}

/** Thread replies for a ticket, oldest first (owner or admin via RLS). */
export async function listSupportTicketMessages(
  ticketId: string,
): Promise<SupportTicketMessageRow[]> {
  const { data, error } = await supabase
    .from("support_ticket_messages")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

/** Append a reply to the thread (user -> own non-closed ticket, admin -> any ticket). */
export async function sendSupportTicketMessage(
  senderId: string,
  ticketId: string,
  senderRole: SupportTicketMessageRole,
  body: string,
): Promise<SupportTicketMessageRow> {
  const row = buildSupportMessageInsertRow(ticketId, senderId, senderRole, body);
  const { data, error } = await supabase
    .from("support_ticket_messages")
    .insert(row)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Your reply could not be sent. Please try again.");
  return data;
}

/** Admin inbox: every ticket, newest activity first (RLS: admins select all). */
export async function listSupportInboxTickets(limit = 100): Promise<SupportTicketRow[]> {
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

/** Admin: mark a ticket resolved (sets resolved_at; admin_reply mirrors the latest reply). */
export async function adminResolveSupportTicket(ticketId: string): Promise<SupportTicketRow> {
  const { data, error } = await supabase
    .from("support_tickets")
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("id", ticketId)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("This ticket could not be resolved. Please try again.");
  return data;
}

/** Admin: reopen a resolved / closed ticket back to open. */
export async function adminReopenSupportTicket(ticketId: string): Promise<SupportTicketRow> {
  const { data, error } = await supabase
    .from("support_tickets")
    .update({ status: "open", resolved_at: null, user_confirmed_at: null })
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
  userId: string,
  limit: number = SUPPORT_TICKET_HISTORY_LIMIT,
): Promise<SupportTicketRow[]> {
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("user_id", userId)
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
    .eq("user_id", userId)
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
    /support_ticket/i.test(message) &&
    /(does not exist|could not find)/i.test(message)
  );
}

function isMissingMessagesTableError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : null;
  if (code === "42P01" || code === "PGRST205") return true;
  const message = "message" in error ? (error as { message?: unknown }).message : null;
  return (
    typeof message === "string" &&
    /support_ticket_messages/i.test(message) &&
    /(does not exist|could not find)/i.test(message)
  );
}

function isBlockedTransitionError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : null;
  if (code === "42501" || code === "23514") return true;
  const message = "message" in error ? (error as { message?: unknown }).message : null;
  return (
    typeof message === "string" &&
    /can only be|Only the ticket status|follow-up note|is managed by the server/i.test(message)
  );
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

/** Calm error copy for thread replies / thread refresh. */
export function getSupportReplyErrorMessage(error: unknown): string {
  if (isMissingMessagesTableError(error)) {
    return "Ticket replies aren't available yet. Please try again later.";
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (code === "42501") {
      return "This ticket can't take a reply right now. Refresh and try again.";
    }
  }
  if (isBlockedTransitionError(error)) {
    return "This ticket can't take a reply right now. Refresh and try again.";
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Your reply could not be sent. Please try again.";
}

