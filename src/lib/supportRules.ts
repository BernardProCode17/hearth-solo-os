import type { SupportTicketInsert, SupportTicketStatus } from "@/types/contracts";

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
 * Ticket reference like "HEA-261224-7F3A" (date + 4 random hex chars).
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
  return `HEA-${datePart}-${suffix}`;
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

/** Clean support email subject: "[Hearth 1.10.0] Bug — Title (HEA-…)". */
export function buildSupportTicketEmailSubject(input: {
  reference: string;
  subject: string;
  category: string;
  appVersion: string;
}): string {
  const title = input.subject.trim() || "Support request";
  return `[Hearth ${input.appVersion}] ${input.category} — ${title} (${input.reference})`;
}

/** Structured plain-text support email body (ticket details + message). */
export function buildSupportTicketEmailBody(input: SupportTicketEmailInput): string {
  const lines: string[] = [];
  lines.push("Hello Hearth support,");
  lines.push("");
  lines.push(input.message.trim());
  lines.push("");
  lines.push("TICKET DETAILS");
  lines.push(`${"Reference".padEnd(12)} ${input.reference}`);
  lines.push(`${"Category".padEnd(12)} ${input.category}`);
  lines.push(`${"Subject".padEnd(12)} ${input.subject.trim()}`);
  if (input.appVersion) lines.push(`${"App".padEnd(12)} Hearth ${input.appVersion}${input.platform ? ` (${input.platform})` : ""}`);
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
  lines.push("Sent from Hearth — Solo OS");
  return lines.join("\n");
}

export type SupportEmailStatus = "sent" | "saved" | "cancelled" | "undetermined";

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
