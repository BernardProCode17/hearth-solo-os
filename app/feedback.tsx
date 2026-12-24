import { useState } from "react";
import { ScrollView, Text, View } from "react-native";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { SupportTicketForm } from "@/components/feedback/SupportTicketForm";
import { SupportTicketList } from "@/components/feedback/SupportTicketList";
import { ScreenHeader, SegmentedControl } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import { getSupportEmail } from "@/lib/supportRules";

type FeedbackMode = "feedback" | "support";

/**
 * Feedback (#20, v1.5.1 -> v1.10.0): moved out of Profile into More -> App as
 * its own screen. Two tabs:
 * - Quick feedback: a bug / idea / polish note straight to `public.feedback`.
 * - Email support (Batch 4): a ticketing form (subject, category, message,
 *   optional screenshot) that logs `public.support_tickets`, opens a clean
 *   support email, and lists the user's recent tickets with status. v1.10.1:
 *   tap a ticket for its Ticket Details sheet (message, screenshot preview,
 *   support reply, Confirm resolved / Reopen).
 */
export default function FeedbackScreen() {
  const { user } = useAuth();
  const [mode, setMode] = useState<FeedbackMode>("feedback");
  const [ticketRefreshKey, setTicketRefreshKey] = useState(0);

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="Feedback" backLabel="More" onBack={() => goBackOr("/more")} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode={KEYBOARD_DISMISS_MODE}
        showsVerticalScrollIndicator={false}
      >
        <SegmentedControl
          options={[
            { value: "feedback", label: "Quick feedback" },
            { value: "support", label: "Email support" },
          ]}
          value={mode}
          onChange={setMode}
          className="mb-3"
        />

        {mode === "feedback" ? (
          <>
            <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
              Tell us what to fix, add, or polish. Notes go straight to the Hearth team.
            </Text>
            <FeedbackForm standalone />
          </>
        ) : (
          <>
            <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
              Open a support ticket and we&apos;ll reply by email. Add a screenshot if it helps —
              signed-in tickets keep a reference; tap any ticket under Your tickets to read the
              support reply, confirm a fix, or reopen it.
            </Text>
            <SupportTicketForm onTicketSaved={() => setTicketRefreshKey((key) => key + 1)} />
            <SupportTicketList signedIn={user !== null} refreshKey={ticketRefreshKey} />
            <Text className="mt-3 text-center font-inter-regular text-xs text-text-secondary">
              Prefer to write from your own mail app? Email {getSupportEmail()}.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}
