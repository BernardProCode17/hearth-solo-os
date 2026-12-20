import { useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickChoiceRow, QuickTextField } from "@/components/quick-create/FormControls";
import { Card, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  FEEDBACK_CATEGORIES,
  HEARTH_APP_VERSION,
  HEARTH_FEEDBACK_EMAIL,
  buildFeedbackMailto,
  validateFeedbackDraft,
  type FeedbackCategory,
} from "@/lib/feedbackRules";
import { hearthTokens } from "@/theme/tokens";

export type ProfileFeedbackCardProps = {
  /** Prefills the optional reply-to field (profile email or auth email). */
  defaultEmail?: string | null;
  /** App version included in the prefilled email (defaults to the current build). */
  appVersion?: string;
};

const CATEGORY_OPTIONS: { value: FeedbackCategory; label: string }[] = FEEDBACK_CATEGORIES.map(
  (category) => ({ value: category, label: category }),
);

/**
 * Profile Feedback card: compose a bug/idea/polish note and hand it to the
 * device email app with a prefilled `mailto:` link. No server writes and no
 * local storage — the message stays in component state only.
 */
export function ProfileFeedbackCard({
  defaultEmail,
  appVersion = HEARTH_APP_VERSION,
}: ProfileFeedbackCardProps) {
  const [category, setCategory] = useState<FeedbackCategory>("Idea");
  const [message, setMessage] = useState("");
  const [replyTo, setReplyTo] = useState(defaultEmail ?? "");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async () => {
    if (sending) return;
    setError(null);
    setNotice(null);

    const result = validateFeedbackDraft({ category, message, replyTo });
    if (!result.ok) {
      setError(result.error);
      return;
    }

    const url = buildFeedbackMailto(result.payload, {
      appVersion,
      platform: Platform.OS,
    });

    setSending(true);
    try {
      await Linking.openURL(url);
      setNotice("Opening your email app with your feedback ready to send.");
    } catch {
      setError(`No email app is available. Send your feedback to ${HEARTH_FEEDBACK_EMAIL}.`);
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="mt-4">
      <Text className="font-inter-semibold text-base text-text-primary">Feedback</Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        Send a bug, idea, or polish note to the Hearth developer. Your email app opens with the
        message prefilled — nothing is stored or sent from the app itself.
      </Text>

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
      />
      <QuickTextField
        label="Reply-to email (optional)"
        value={replyTo}
        onChangeText={(value) => {
          setReplyTo(value);
          setNotice(null);
        }}
        placeholder="you@example.com"
        autoCapitalize="none"
      />

      <Pressable
        onPress={() => void handleSend()}
        disabled={sending}
        accessibilityRole="button"
        accessibilityLabel="Send feedback"
        className={cn(
          "mt-4 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
          sending && "opacity-60",
        )}
      >
        {sending ? (
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
        ) : (
          <>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={16}
              color={hearthTokens.colors.primary}
            />
            <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Send feedback</Text>
          </>
        )}
      </Pressable>

      {notice ? (
        <Text className="mt-2 font-inter-medium text-xs text-success">{notice}</Text>
      ) : null}
      {error ? (
        <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} />
      ) : null}
      <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
        Goes to {HEARTH_FEEDBACK_EMAIL}
      </Text>
    </Card>
  );
}
