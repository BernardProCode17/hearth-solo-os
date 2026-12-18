import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

import { SafetyForm } from "@/components/safety/SafetyForm";
import { InlineError, ScreenHeader } from "@/components/ui";
import { useSafety } from "@/context/SafetyContext";
import { goBackOr } from "@/lib/navigation";
import { hearthTokens } from "@/theme/tokens";

/**
 * Safety & ICE Card (#6): medical/allergies, emergency contacts synced with the
 * profile default contact, pet care, entry notes, and offline PDF export.
 */
export default function SafetyScreen() {
  const {
    card,
    profile,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
  } = useSafety();

  const [savedNotice, setSavedNotice] = useState(false);

  const showSpinner = loading && profile === null && !card.updated_at;

  const handleRefresh = () => {
    setSavedNotice(false);
    void refresh();
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader
        title="Safety & ICE Card"
        backLabel="More"
        onBack={() => goBackOr("/more")}
      />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={hearthTokens.colors.primary}
              colors={[hearthTokens.colors.primary]}
            />
          }
        >
          <Text className="font-inter-regular text-sm text-text-secondary">
            Keep this card current for emergencies; export an offline PDF anytime.
          </Text>

          {error ? (
            <InlineError
              message={error}
              actionLabel="Retry"
              onAction={handleRefresh}
              className="mt-4"
            />
          ) : null}

          {actionError ? (
            <InlineError message={actionError} onDismiss={clearActionError} className="mt-3" />
          ) : null}

          {savedNotice ? (
            <Text className="mt-3 font-inter-semibold text-sm text-success">
              Safety card saved — primary contact synced to Profile.
            </Text>
          ) : null}

          {showSpinner ? (
            <View className="items-center py-10">
              <ActivityIndicator color={hearthTokens.colors.primary} />
            </View>
          ) : (
            <View className="mt-3">
              <SafetyForm
                key={card.updated_at ?? "empty"}
                card={card}
                profile={profile}
                onSaved={() => setSavedNotice(true)}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
