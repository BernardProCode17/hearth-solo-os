import { isLikelyEmail } from "@/lib/profileRules";

/**
 * Pure Profile Feedback rules: categories, draft validation, and the prefilled
 * `mailto:` link builder used by the in-app feedback form. No storage and no
 * network calls — the email app handles delivery.
 */

export const HEARTH_APP_VERSION = "1.0.1";
export const HEARTH_FEEDBACK_EMAIL = "bernardanthonyclarke1292@gmail.com";

export const FEEDBACK_CATEGORIES = ["Bug", "Idea", "Polish", "Other"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_MESSAGE_MIN_LENGTH = 5;
export const FEEDBACK_MESSAGE_MAX_LENGTH = 1500;

export interface FeedbackDraftInput {
  category: FeedbackCategory;
  message: string;
  replyTo: string;
}

export interface FeedbackPayload {
  category: FeedbackCategory;
  message: string;
  replyTo: string | null;
}

export type FeedbackValidationResult =
  | { ok: true; payload: FeedbackPayload }
  | { ok: false; error: string };

export interface FeedbackContextInfo {
  appVersion: string;
  platform: string;
}

/** Validate the feedback form draft (trimmed message, optional valid reply-to). */
export function validateFeedbackDraft(draft: FeedbackDraftInput): FeedbackValidationResult {
  const message = draft.message.trim();
  if (message.length < FEEDBACK_MESSAGE_MIN_LENGTH) {
    return {
      ok: false,
      error: `Tell us a little more (at least ${FEEDBACK_MESSAGE_MIN_LENGTH} characters).`,
    };
  }
  if (message.length > FEEDBACK_MESSAGE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Keep it under ${FEEDBACK_MESSAGE_MAX_LENGTH} characters.`,
    };
  }

  const replyTo = draft.replyTo.trim();
  if (replyTo.length > 0 && !isLikelyEmail(replyTo)) {
    return { ok: false, error: "Enter a valid reply-to email address, or leave it blank." };
  }

  return {
    ok: true,
    payload: {
      category: draft.category,
      message,
      replyTo: replyTo.length > 0 ? replyTo : null,
    },
  };
}

export function buildFeedbackSubject(category: FeedbackCategory, appVersion: string): string {
  return `Hearth feedback — ${category} (v${appVersion})`;
}

export function buildFeedbackBody(payload: FeedbackPayload, info: FeedbackContextInfo): string {
  const lines = [
    payload.message,
    "",
    `Topic: ${payload.category}`,
    `Reply to: ${payload.replyTo ?? "not provided"}`,
    `Sent from Hearth — Solo OS v${info.appVersion} (${info.platform})`,
  ];
  return lines.join("\n");
}

/** Build the encoded `mailto:` URL for the feedback payload. */
export function buildFeedbackMailto(
  payload: FeedbackPayload,
  info: FeedbackContextInfo,
  recipient: string = HEARTH_FEEDBACK_EMAIL,
): string {
  const subject = encodeURIComponent(buildFeedbackSubject(payload.category, info.appVersion));
  const body = encodeURIComponent(buildFeedbackBody(payload, info));
  return `mailto:${recipient}?subject=${subject}&body=${body}`;
}
