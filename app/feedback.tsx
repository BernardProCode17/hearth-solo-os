import { ScrollView, Text, View } from "react-native";

import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { ScreenHeader } from "@/components/ui";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";

/**
 * Feedback (#20, v1.5.1): moved out of Profile into More -> App as its own
 * screen. Composes a bug / idea / polish note and submits it straight to
 * Supabase (`public.feedback`).
 */
export default function FeedbackScreen() {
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
        <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
          Tell us what to fix, add, or polish. Notes go straight to the Hearth team.
        </Text>
        <FeedbackForm standalone />
      </ScrollView>
    </View>
  );
}
