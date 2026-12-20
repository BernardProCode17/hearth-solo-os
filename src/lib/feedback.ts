import { buildFeedbackInsertRow, type FeedbackCategory, type FeedbackPayload } from "@/lib/feedbackRules";
import { supabase } from "@/lib/supabase";
import type { FeedbackRow } from "@/types/contracts";

/**
 * In-app Feedback data access: inserts one row into `public.feedback`
 * (`007_feedback.sql`). RLS lets authenticated users insert and select only
 * their own rows; the insert is row-verified via the select-own policy.
 */

export interface SubmitFeedbackInput {
  category: FeedbackCategory;
  message: string;
  appVersion?: string;
}

export async function submitFeedback(
  userId: string,
  input: SubmitFeedbackInput,
): Promise<FeedbackRow> {
  const payload: FeedbackPayload = { category: input.category, message: input.message };
  const row = buildFeedbackInsertRow(userId, payload, input.appVersion);

  const { data, error } = await supabase.from("feedback").insert(row).select("*").maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Feedback could not be sent. Please try again.");
  return data;
}

function isMissingFeedbackTableError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : null;
  if (code === "42P01" || code === "PGRST205") return true;
  const message = "message" in error ? (error as { message?: unknown }).message : null;
  return (
    typeof message === "string" &&
    /feedback/i.test(message) &&
    /(does not exist|could not find)/i.test(message)
  );
}

export function getFeedbackErrorMessage(error: unknown): string {
  if (isMissingFeedbackTableError(error)) {
    return "Feedback isn't available yet. Please try again later.";
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Feedback could not be sent. Please try again.";
}
