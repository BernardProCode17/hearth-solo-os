import type { FeedbackInsert } from "@/types/contracts";

/**
 * Pure Profile Feedback rules: categories, draft validation, and the insert
 * row builder for in-app feedback submissions (`public.feedback`). No email
 * addresses, no storage, no runtime dependencies.
 */

export const KEEPWELL_APP_VERSION = "1.13.0";

export const FEEDBACK_CATEGORIES = ["Bug", "Idea", "Polish", "Other"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_MESSAGE_MIN_LENGTH = 5;
export const FEEDBACK_MESSAGE_MAX_LENGTH = 1500;

export interface FeedbackDraftInput {
  category: FeedbackCategory;
  message: string;
}

export interface FeedbackPayload {
  category: FeedbackCategory;
  message: string;
}

export type FeedbackValidationResult =
  | { ok: true; payload: FeedbackPayload }
  | { ok: false; error: string };

/** Validate the feedback form draft (trimmed message, known topic). */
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
  if (!FEEDBACK_CATEGORIES.includes(draft.category)) {
    return { ok: false, error: "Choose a feedback topic." };
  }

  return {
    ok: true,
    payload: { category: draft.category, message },
  };
}

/** Build the `feedback` insert row (user-scoped; RLS re-checks auth.uid()). */
export function buildFeedbackInsertRow(
  userId: string,
  payload: FeedbackPayload,
  appVersion: string = KEEPWELL_APP_VERSION,
): FeedbackInsert {
  return {
    user_id: userId,
    category: payload.category,
    message: payload.message,
    app_version: appVersion,
  };
}
