import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { SupportTicketForm } from "@/components/feedback/SupportTicketForm";
import { SupportTicketList } from "@/components/feedback/SupportTicketList";
import { ScreenHeader, SegmentedControl } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/LanguageContext";
import { useSafety } from "@/context/SafetyContext";
import { useThemeColors } from "@/context/ThemeContext";
import { hasAdminAccess } from "@/lib/accessTagRules";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import { getSupportEmail } from "@/lib/supportRules";

type FeedbackMode = "feedback" | "support";

/**
 * Feedback (#20, v1.5.1 -> v1.10.2): moved out of Profile into More -> App as
 * its own screen. Two tabs:
 * - Quick feedback: a bug / idea / polish note straight to `public.feedback`.
 * - Email support (Batch 4): a ticketing form (subject, category, message,
 *   optional screenshot) that logs `public.support_tickets`, opens a clean
 *   support email, and lists the user's recent tickets with status.
 *   v1.10.1: tap a ticket for Ticket Details (Confirm resolved / Reopen).
 *   v1.10.2: the in-app threaded conversation (replies right inside Ticket
 *   Details) plus an admin-only Support Inbox entry.
 *   v1.14.0: `?tab=support` opens straight on the Email support tab (used by
 *   the About Keepwell OS card's Email support quick link).
 */
export default function FeedbackScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const { user } = useAuth();
  const { profile } = useSafety();
  const { t } = useI18n();
  const colors = useThemeColors();
  const isAdmin = hasAdminAccess(profile);
  const [mode, setMode] = useState<FeedbackMode>(() =>
    params.tab === "support" ? "support" : "feedback",
  );
  const [ticketRefreshKey, setTicketRefreshKey] = useState(0);

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title={t("feedback.title")}
        backLabel={t("feedback.more")}
        onBack={() => goBackOr("/more")}
      />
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
            { value: "feedback", label: t("feedback.tabQuick") },
            { value: "support", label: t("feedback.tabEmail") },
          ]}
          value={mode}
          onChange={setMode}
          className="mb-3"
        />

        {mode === "feedback" ? (
          <>
            <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
              Tell us what to fix, add, or polish. Notes go straight to the Keepwell OS team.
            </Text>
            <FeedbackForm standalone />
          </>
        ) : (
          <>
            <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
              Open a support ticket and we&apos;ll reply right here in the app. Add a screenshot if
              it helps — signed-in tickets keep a reference; tap any ticket under Your tickets to
              read the thread, reply, confirm a fix, or reopen it.
            </Text>

            {isAdmin ? (
              <Pressable
                onPress={() => router.push("/support-inbox")}
                accessibilityRole="button"
                accessibilityLabel={t("feedback.openSupportInboxA11y")}
                accessibilityHint="Admin only: every ticket, replies as Support, and resolution"
                className="mb-3 flex-row items-center rounded-2xl border border-primary bg-primary-soft px-3 py-3 active:opacity-80"
              >
                <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-surface">
                  <Ionicons name="chatbubbles-outline" size={18} color={colors.primary} />
                </View>
                <View className="flex-1 pr-2">
                  <Text className="font-inter-semibold text-sm text-primary">
                    {t("feedback.supportInbox")}
                  </Text>
                  <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                    Admin — every ticket, reply as Support, mark resolved.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              </Pressable>
            ) : null}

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
