import type {
  SupportTicketInsert,
  SupportTicketMessageInsert,
  SupportTicketMessageRole,
  SupportTicketMessageRow,
  SupportTicketStatus,
} from "@/types/contracts";

/**
 * Pure rules for the Feedback -> Email support ticket flow (v1.10.0, Batch 4):
 * support address resolution, ticket draft validation, ticket reference
 * generation, email subject/body formatting, insert-row building, and status
 * copy. Zero runtime dependencies so this file can be executed with Node.
 */

/** Placeholder support inbox — override with EXPO_PUBLIC_SUPPORT_EMAIL. */
export const DEFAULT_SUPPORT_EMAIL = "support@keepwellos.com";

export function getSupportEmail(): string {
  const configured = (process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? "").trim();
  return configured.length > 0 ? configured : DEFAULT_SUPPORT_EMAIL;
}

export const SUPPORT_CATEGORIES = ["Bug", "Account", "Idea", "Polish", "Other"] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export const SUPPORT_SUBJECT_MIN_LENGTH = 3;
export const SUPPORT_SUBJECT_MAX_LENGTH = 120;
export const SUPPORT_MESSAGE_MIN_LENGTH = 10;
export const SUPPORT_MESSAGE_MAX_LENGTH = 2000;
/** How many past tickets the Feedback screen lists. */
export const SUPPORT_TICKET_HISTORY_LIMIT = 20;

export const SUPPORT_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export function getSupportTicketStatusLabel(status: string | null | undefined): string {
  if (status && status in SUPPORT_STATUS_LABELS) {
    return SUPPORT_STATUS_LABELS[status as SupportTicketStatus];
  }
  return "Open";
}

export type SupportTicketStatusTone = "warning" | "primary" | "success" | "neutral";

/** Badge tone per status (open = warning, in progress = primary, resolved = success, closed = neutral). */
export function getSupportTicketStatusTone(
  status: string | null | undefined,
): SupportTicketStatusTone {
  switch (status) {
    case "in_progress":
      return "primary";
    case "resolved":
      return "success";
    case "closed":
      return "neutral";
    default:
      return "warning";
  }
}

export interface SupportTicketDraftInput {
  subject: string;
  category: SupportCategory;
  message: string;
}

export interface SupportTicketPayload {
  subject: string;
  category: SupportCategory;
  message: string;
}

export type SupportTicketValidationResult =
  | { ok: true; payload: SupportTicketPayload }
  | { ok: false; error: string };

export function validateSupportTicketDraft(
  draft: SupportTicketDraftInput,
): SupportTicketValidationResult {
  const subject = (draft.subject ?? "").trim();
  if (subject.length < SUPPORT_SUBJECT_MIN_LENGTH) {
    return {
      ok: false,
      error: `Add a short subject (at least ${SUPPORT_SUBJECT_MIN_LENGTH} characters).`,
    };
  }
  if (subject.length > SUPPORT_SUBJECT_MAX_LENGTH) {
    return { ok: false, error: `Keep the subject under ${SUPPORT_SUBJECT_MAX_LENGTH} characters.` };
  }
  if (!(SUPPORT_CATEGORIES as readonly string[]).includes(draft.category)) {
    return { ok: false, error: "Choose a support category." };
  }
  const message = (draft.message ?? "").trim();
  if (message.length < SUPPORT_MESSAGE_MIN_LENGTH) {
    return {
      ok: false,
      error: `Tell us what happened (at least ${SUPPORT_MESSAGE_MIN_LENGTH} characters).`,
    };
  }
  if (message.length > SUPPORT_MESSAGE_MAX_LENGTH) {
    return { ok: false, error: `Keep it under ${SUPPORT_MESSAGE_MAX_LENGTH} characters.` };
  }
  return { ok: true, payload: { subject, category: draft.category, message } };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Ticket reference like "KW-261224-7F3A" (date + 4 random hex chars).
 * Pass `random` (0–1) for deterministic checks.
 */
export function buildSupportTicketReference(
  date: Date = new Date(),
  random: number = Math.random(),
): string {
  const datePart = `${pad2(date.getFullYear() % 100)}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
  const bounded = Math.min(Math.max(random, 0), 0.999999);
  const suffix = Math.floor(bounded * 0x10000)
    .toString(16)
    .toUpperCase()
    .padStart(4, "0");
  return `KW-${datePart}-${suffix}`;
}

export interface SupportTicketMeta {
  reference: string;
  appVersion?: string | null;
  platform?: string | null;
  contactEmail?: string | null;
  screenshotPath?: string | null;
}

/** `support_tickets` insert row (user-scoped; RLS re-checks auth.uid()). */
export function buildSupportTicketInsertRow(
  userId: string,
  payload: SupportTicketPayload,
  meta: SupportTicketMeta,
): SupportTicketInsert {
  return {
    user_id: userId,
    reference: meta.reference,
    subject: payload.subject,
    category: payload.category,
    message: payload.message,
    status: "open",
    app_version: meta.appVersion ?? null,
    platform: meta.platform ?? null,
    contact_email: meta.contactEmail ?? null,
    screenshot_path: meta.screenshotPath ?? null,
  };
}

export interface SupportTicketEmailInput {
  reference: string;
  subject: string;
  category: string;
  message: string;
  contactEmail?: string | null;
  appVersion?: string | null;
  platform?: string | null;
  screenshotName?: string | null;
  senderName?: string | null;
}

/** Clean support email subject: "[Keepwell OS 1.10.0] Bug — Title (KW-…)". */
export function buildSupportTicketEmailSubject(input: {
  reference: string;
  subject: string;
  category: string;
  appVersion: string;
}): string {
  const title = input.subject.trim() || "Support request";
  return `[Keepwell OS ${input.appVersion}] ${input.category} — ${title} (${input.reference})`;
}

/** Structured plain-text support email body (ticket details + message). */
export function buildSupportTicketEmailBody(input: SupportTicketEmailInput): string {
  const lines: string[] = [];
  lines.push("Hello Keepwell OS support,");
  lines.push("");
  lines.push(input.message.trim());
  lines.push("");
  lines.push("TICKET DETAILS");
  lines.push(`${"Reference".padEnd(12)} ${input.reference}`);
  lines.push(`${"Category".padEnd(12)} ${input.category}`);
  lines.push(`${"Subject".padEnd(12)} ${input.subject.trim()}`);
  if (input.appVersion) lines.push(`${"App".padEnd(12)} Keepwell OS ${input.appVersion}${input.platform ? ` (${input.platform})` : ""}`);
  if (input.contactEmail) lines.push(`${"Account".padEnd(12)} ${input.contactEmail}`);
  lines.push(
    `${"Screenshot".padEnd(12)} ${
      input.screenshotName && input.screenshotName.trim().length > 0
        ? `Attached: ${input.screenshotName.trim()}`
        : "None"
    }`,
  );
  lines.push("");
  lines.push("Thanks,");
  if (input.senderName && input.senderName.trim().length > 0) lines.push(input.senderName.trim());
  if (input.contactEmail) lines.push(input.contactEmail);
  lines.push("");
  lines.push("Sent from Keepwell OS — Solo OS");
  return lines.join("\n");
}

export type SupportEmailStatus = "sent" | "saved" | "cancelled" | "undetermined";

// ------------------------------------------------------------------
// v1.10.1: ticket details + hybrid resolution (Confirm resolved / Reopen)
// ------------------------------------------------------------------

/** Resolved tickets close automatically after this many days without a reply. */
export const SUPPORT_AUTO_CLOSE_DAYS = 7;
export const SUPPORT_FOLLOW_UP_MAX_LENGTH = 500;

export const SUPPORT_AUTO_CLOSE_HELPER_TEXT =
  "Resolved tickets close automatically after 7 days without a reply.";

export const SUPPORT_WAITING_REPLY_TEXT = "Waiting for support reply.";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse an ISO timestamp (null when empty/invalid). */
export function parseTicketTimestamp(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** When a resolved ticket auto-closes (resolved_at + 7 days), or null. */
export function getAutoCloseAt(resolvedAt: string | null | undefined): Date | null {
  const resolved = parseTicketTimestamp(resolvedAt);
  if (!resolved) return null;
  return new Date(resolved.getTime() + SUPPORT_AUTO_CLOSE_DAYS * DAY_MS);
}

/** True when a resolved ticket is past the 7-day auto-close window. */
export function isResolvedPastAutoClose(
  resolvedAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  const closeAt = getAutoCloseAt(resolvedAt);
  if (!closeAt) return false;
  return now.getTime() >= closeAt.getTime();
}

/** Whole days left before auto-close (0 when due/past; null when not resolved). */
export function getAutoCloseDaysLeft(
  resolvedAt: string | null | undefined,
  now: Date = new Date(),
): number | null {
  const closeAt = getAutoCloseAt(resolvedAt);
  if (!closeAt) return null;
  return Math.max(0, Math.ceil((closeAt.getTime() - now.getTime()) / DAY_MS));
}

/** Short calm caption for the auto-close countdown. */
export function getAutoCloseLabel(
  resolvedAt: string | null | undefined,
  now: Date = new Date(),
): string | null {
  const daysLeft = getAutoCloseDaysLeft(resolvedAt, now);
  if (daysLeft === null) return null;
  if (daysLeft <= 0) return "Auto-closing now";
  if (daysLeft === 1) return "Auto-closes in 1 day";
  return `Auto-closes in ${daysLeft} days`;
}

export interface SupportTicketActionState {
  /** Show Confirm resolved + Reopen (ticket is resolved and inside the window). */
  canResolve: boolean;
  /** Show the 7-day auto-close helper text. */
  showAutoCloseHint: boolean;
  /** Show "Waiting for support reply." (no admin reply yet). */
  awaitingReply: boolean;
}

/** Which Ticket Details actions apply to a ticket's status (v1.10.1). */
export function getTicketActionState(ticket: {
  status: string | null | undefined;
  admin_reply?: string | null;
  resolved_at?: string | null;
}): SupportTicketActionState {
  const status = ticket.status ?? "open";
  const hasReply = Boolean((ticket.admin_reply ?? "").trim());
  const resolved = status === "resolved";
  return {
    canResolve: resolved,
    showAutoCloseHint: resolved,
    awaitingReply: !hasReply,
  };
}

/** Trimmed admin reply (null when absent). */
export function getTicketReplyText(ticket: { admin_reply?: string | null }): string | null {
  const reply = (ticket.admin_reply ?? "").trim();
  return reply.length > 0 ? reply : null;
}

/** Trimmed reopen follow-up note (null when absent). */
export function getTicketFollowUpNote(ticket: { reopen_note?: string | null }): string | null {
  const note = (ticket.reopen_note ?? "").trim();
  return note.length > 0 ? note : null;
}

/** Validate the optional reopen follow-up note (empty is allowed). */
export function validateFollowUpNote(note: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = (note ?? "").trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (trimmed.length > SUPPORT_FOLLOW_UP_MAX_LENGTH) {
    return { ok: false, error: `Keep the follow-up note to ${SUPPORT_FOLLOW_UP_MAX_LENGTH} characters or fewer.` };
  }
  return { ok: true, value: trimmed };
}

const DETAIL_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "Dec 24, 2026" from an ISO timestamp ("" when invalid). */
export function formatTicketDateLabel(value: string | null | undefined): string {
  const parsed = parseTicketTimestamp(value);
  if (!parsed) return "";
  return `${DETAIL_MONTHS[parsed.getMonth()] ?? ""} ${parsed.getDate()}, ${parsed.getFullYear()}`;
}

/** "Dec 24, 2026 · 3:05 PM" from an ISO timestamp ("" when invalid). */
export function formatTicketDateTimeLabel(value: string | null | undefined): string {
  const parsed = parseTicketTimestamp(value);
  if (!parsed) return "";
  const date = formatTicketDateLabel(value);
  const hours24 = parsed.getHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(parsed.getMinutes()).padStart(2, "0");
  const suffix = hours24 >= 12 ? "PM" : "AM";
  return `${date} · ${hours12}:${minutes} ${suffix}`;
}

// ------------------------------------------------------------------
// v1.10.2: in-app threaded conversation + Support Inbox (admin)
// ------------------------------------------------------------------

export const SUPPORT_REPLY_MAX_LENGTH = 2000;
export const SUPPORT_IN_APP_REPLY_NOTE =
  "Replies happen right here in the app — no need to email back.";
export const SUPPORT_CLOSED_REPLY_HINT = "This ticket is closed. Tap Reopen to reply again.";
export const SUPPORT_NO_REPLIES_TEXT =
  "No replies yet — support's answer will appear here.";

export type SupportThreadMode = "user" | "admin";

/** Validate a thread reply body (trimmed, 1–2000 chars). */
export function validateSupportReplyDraft(
  body: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = (body ?? "").trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Write a reply first." };
  }
  if (trimmed.length > SUPPORT_REPLY_MAX_LENGTH) {
    return { ok: false, error: `Keep your reply under ${SUPPORT_REPLY_MAX_LENGTH} characters.` };
  }
  return { ok: true, value: trimmed };
}

/** `support_ticket_messages` insert row (role-gated by RLS). */
export function buildSupportMessageInsertRow(
  ticketId: string,
  senderId: string,
  senderRole: SupportTicketMessageRole,
  body: string,
): SupportTicketMessageInsert {
  return {
    ticket_id: ticketId,
    sender_id: senderId,
    sender_role: senderRole,
    body: body.trim(),
  };
}

export interface SupportThreadItem {
  id: string;
  role: SupportTicketMessageRole;
  body: string;
  createdAt: string;
  /** Only the initial ticket submission carries the ticket screenshot. */
  screenshotPath: string | null;
  /** True for the original ticket submission message. */
  isInitial: boolean;
}

export interface SupportThreadTicketLike {
  id: string;
  message: string;
  created_at: string;
  screenshot_path: string | null;
}

/**
 * Chronological thread for Ticket Details: the original ticket message (with
 * its screenshot) first, then every reply sorted by created_at (ties by id).
 */
export function buildSupportThread(
  ticket: SupportThreadTicketLike,
  messages: SupportTicketMessageRow[],
): SupportThreadItem[] {
  const sorted = [...messages].sort((a, b) => {
    const aTime = parseTicketTimestamp(a.created_at)?.getTime() ?? 0;
    const bTime = parseTicketTimestamp(b.created_at)?.getTime() ?? 0;
    if (aTime !== bTime) return aTime - bTime;
    return a.id.localeCompare(b.id);
  });
  const initial: SupportThreadItem = {
    id: `ticket-${ticket.id}`,
    role: "user",
    body: ticket.message,
    createdAt: ticket.created_at,
    screenshotPath: ticket.screenshot_path,
    isInitial: true,
  };
  return [
    initial,
    ...sorted.map((message) => ({
      id: message.id,
      role: message.sender_role,
      body: message.body,
      createdAt: message.created_at,
      screenshotPath: null,
      isInitial: false,
    })),
  ];
}

/** Bubble label: "Support" for admin messages; "You" (user view) / "Customer" (admin view). */
export function getSupportThreadRoleLabel(
  role: SupportTicketMessageRole,
  mode: SupportThreadMode = "user",
): string {
  if (role === "admin") return "Support";
  return mode === "admin" ? "Customer" : "You";
}

/** Number of replies in the thread (excludes the initial ticket message). */
export function countSupportThreadReplies(messages: SupportTicketMessageRow[]): number {
  return messages.length;
}

export const SUPPORT_INBOX_FILTERS = ["all", "open", "resolved", "closed"] as const;
export type SupportInboxFilter = (typeof SUPPORT_INBOX_FILTERS)[number];

export const SUPPORT_INBOX_FILTER_LABELS: Record<SupportInboxFilter, string> = {
  all: "All",
  open: "Open",
  resolved: "Resolved",
  closed: "Closed",
};

/** Inbox filter match ("open" includes in_progress tickets). */
export function matchesSupportInboxFilter(
  status: string | null | undefined,
  filter: SupportInboxFilter,
): boolean {
  const current = status ?? "open";
  if (filter === "all") return true;
  if (filter === "open") return current === "open" || current === "in_progress";
  if (filter === "resolved") return current === "resolved";
  return current === "closed";
}

export interface SupportInboxCounts {
  all: number;
  open: number;
  resolved: number;
  closed: number;
}

/** Chip counts for the Support Inbox filters. */
export function getSupportInboxCounts(tickets: { status?: string | null }[]): SupportInboxCounts {
  const counts: SupportInboxCounts = { all: tickets.length, open: 0, resolved: 0, closed: 0 };
  for (const ticket of tickets) {
    const status = ticket.status ?? "open";
    if (status === "open" || status === "in_progress") counts.open += 1;
    else if (status === "resolved") counts.resolved += 1;
    else if (status === "closed") counts.closed += 1;
  }
  return counts;
}

/** Newest activity first for the inbox (updated_at, then created_at, then id). */
export function sortSupportInboxTickets<
  T extends { id: string; updated_at?: string | null; created_at?: string | null },
>(tickets: T[]): T[] {
  const time = (value: string | null | undefined): number =>
    parseTicketTimestamp(value)?.getTime() ?? 0;
  return [...tickets].sort((a, b) => {
    const updatedDiff = time(b.updated_at) - time(a.updated_at);
    if (updatedDiff !== 0) return updatedDiff;
    const createdDiff = time(b.created_at) - time(a.created_at);
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });
}

/** Last activity timestamp for a ticket row ("" when unknown). */
export function getLastActivityAt(ticket: {
  updated_at?: string | null;
  created_at?: string | null;
}): string {
  return ticket.updated_at ?? ticket.created_at ?? "";
}

/** Copy shown after the support mail composer closes. */
export function getSupportEmailStatusNotice(status: SupportEmailStatus, reference?: string): string {
  const suffix = reference ? ` Ticket ${reference} is saved in Feedback.` : "";
  switch (status) {
    case "sent":
      return `Support email handed to your mail app.${suffix}`;
    case "saved":
      return `Support email saved as a draft.${suffix}`;
    case "cancelled":
      return `Email cancelled — nothing was sent.${suffix}`;
    default:
      return `Opened your mail app with the support request.${suffix}`;
  }
}

/** Helpful fallback when no email client is configured. */
export function getSupportEmailUnavailableMessage(): string {
  return (
    "No email app is set up on this device. Add a mail account (Mail on iOS, or Gmail/Outlook on Android) and try again — " +
    "your ticket stays saved in Feedback either way."
  );
}

export function getSupportEmailErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Could not open your mail app. Please try again.";
}
