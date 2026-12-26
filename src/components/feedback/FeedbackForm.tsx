import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickChoiceRow, QuickTextField } from "@/components/quick-create/FormControls";
import { Card, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import { trackFeedbackSubmitted } from "@/lib/analytics";
import { getFeedbackErrorMessage, submitFeedback } from "@/lib/feedback";
import {
  FEEDBACK_CATEGORIES,
  KEEPWELL_APP_VERSION,
  validateFeedbackDraft,
  type FeedbackCategory,
} from "@/lib/feedbackRules";

const CATEGORY_OPTIONS: { value: FeedbackCategory; label: string }[] = FEEDBACK_CATEGORIES.map(
  (category) => ({ value: category, label: category }),
);

export type FeedbackFormProps = {
  /**
   * Dedicated-screen layout (v1.5.1, More -> App -> Feedback): no collapse
   * header, form always visible inside a single card.
   */
  standalone?: boolean;
};

/**
 * Feedback composer (v1.5.1, moved from Profile into More -> App): compose a
 * bug/idea/polish note and submit it straight to Supabase (`public.feedback`,
 * insert/select own rows via RLS). No email client, no personal address, no
 * local storage.
 */
export function FeedbackForm({ standalone = false }: FeedbackFormProps) {
  const { user } = useAuth();
  const colors = useThemeColors();
  const [expanded, setExpanded] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>("Idea");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggleExpanded = () => {
    setExpanded((current) => !current);
    setError(null);
  };

  const handleSend = async () => {
    if (sending) return;
    setError(null);
    setNotice(null);

    if (!user) {
      setError("Sign in to send feedback.");
      return;
    }

    const result = validateFeedbackDraft({ category, message });
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setSending(true);
    try {
      await submitFeedback(user.id, {
        category: result.payload.category,
        message: result.payload.message,
        appVersion: KEEPWELL_APP_VERSION,
      });
      setMessage("");
      setNotice("Thanks - your feedback was sent.");
      trackFeedbackSubmitted(result.payload.category);
    } catch (submitError) {
      setError(getFeedbackErrorMessage(submitError));
    } finally {
      setSending(false);
    }
  };

  const formBody = (
    <>
      {!user ? (
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          Sign in to send feedback.
        </Text>
      ) : null}

      <QuickChoiceRow
        label="Topic"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={(value) => {
          setCategory(value);
          setNotice(null);
        }}
      />
      <QuickTextField
        label="Message"
        value={message}
        onChangeText={(value) => {
          setMessage(value);
          setNotice(null);
        }}
        placeholder="What should we fix or improve?"
        multiline
        editable={!sending}
      />

      <Pressable
        onPress={() => void handleSend()}
        disabled={sending || !user}
        accessibilityRole="button"
        accessibilityLabel="Send feedback"
        className={cn(
          "mt-4 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
          (sending || !user) && "opacity-60",
        )}
      >
        {sending ? (
          <ActivityIndicator color={colors.surface} />
        ) : (
          <Text className="font-inter-semibold text-base text-white">Send feedback</Text>
        )}
      </Pressable>

      {notice ? (
        <Text className="mt-2 text-center font-inter-semibold text-sm text-success">{notice}</Text>
      ) : null}
      {error ? <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} /> : null}
      <Text className="mt-2 text-center font-inter-regular text-xs text-text-secondary">
        Stored privately in your Keepwell OS account.
      </Text>
    </>
  );

  if (standalone) {
    return <Card>{formBody}</Card>;
  }

  return (
    <Card className="mt-4">
      <Pressable
        onPress={toggleExpanded}
        accessibilityRole="button"
        accessibilityLabel={expanded ? "Collapse feedback" : "Expand feedback"}
        accessibilityState={{ expanded }}
        className="flex-row items-center active:opacity-70"
      >
        <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
          <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-semibold text-base text-text-primary">Feedback</Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            Send a bug, idea, or polish note.
          </Text>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.textSecondary}
        />
      </Pressable>

      {expanded ? <View className="mt-3 border-t border-border pt-1">{formBody}</View> : null}
    </Card>
  );
}
