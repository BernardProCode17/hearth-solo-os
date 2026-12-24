import { useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";

import { SafetyForm } from "@/components/safety/SafetyForm";
import { SafetySummaryCard } from "@/components/safety/SafetySummaryCard";
import { InlineError, ScreenHeader } from "@/components/ui";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { useThemeColors } from "@/context/ThemeContext";
import { exportIceCardPdf } from "@/lib/icePdfExport";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import { buildIceCardHtml, validateSafetyCardDraft } from "@/lib/safetyRules";

/**
 * Safety & ICE Card (#6, v1.10.0 redesign): opens on a calm, scannable summary
 * (primary emergency contact with one-tap Call / Text, medical rows, pet care,
 * entry notes). "Edit card" switches to the SafetyForm editor; PDF export sits
 * on the summary. The primary contact still syncs to the Profile default.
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
  const { profile: homeProfile } = useOnboarding();
  const colors = useThemeColors();

  const [savedNotice, setSavedNotice] = useState(false);
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const hasPets = homeProfile?.has_pets ?? false;
  const petNames = (homeProfile?.pets ?? [])
    .map((pet) => pet.name.trim())
    .filter((name) => name.length > 0);

  const showSpinner = loading && profile === null && !card.updated_at;

  const handleRefresh = () => {
    setSavedNotice(false);
    setLocalError(null);
    setEditing(false);
    void refresh();
  };

  const handleExportPdf = async () => {
    if (exporting) return;
    setLocalError(null);
    const validated = validateSafetyCardDraft({
      bloodType: card.blood_type ?? "",
      allergies: card.allergies ?? "",
      medicalConditions: card.medical_conditions ?? "",
      medications: card.medications ?? "",
      contacts: card.emergency_contacts.map((contact) => ({ ...contact })),
      petCareNotes: card.pet_care_notes ?? "",
      entryNotes: card.entry_notes ?? "",
    });
    if (!validated.ok) {
      setLocalError(validated.error);
      return;
    }
    setExporting(true);
    try {
      const html = buildIceCardHtml({ card: validated.payload, profile, hasPets });
      await exportIceCardPdf(html);
    } catch (exportError) {
      setLocalError(
        exportError instanceof Error ? exportError.message : "Could not export the PDF.",
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="Safety & ICE Card"
        backLabel="More"
        onBack={() => goBackOr("/more")}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode={KEYBOARD_DISMISS_MODE}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <Text className="font-inter-regular text-sm text-text-secondary">
          {editing
            ? "Update your details and save — changes stay private to your account."
            : "Keep this card current for emergencies; tap Call or Text to reach a contact, or export an offline PDF anytime."}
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

        {localError ? (
          <InlineError message={localError} onDismiss={() => setLocalError(null)} className="mt-3" />
        ) : null}

        {savedNotice ? (
          <Text className="mt-3 font-inter-semibold text-sm text-success">
            Safety card saved — primary contact synced to Profile.
          </Text>
        ) : null}

        {showSpinner ? (
          <View className="items-center py-10">
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : editing ? (
          <View className="mt-3">
            <SafetyForm
              key={card.updated_at ?? "empty"}
              card={card}
              onSaved={() => setSavedNotice(true)}
              onCancel={() => setEditing(false)}
            />
          </View>
        ) : (
          <View className="mt-3">
            <SafetySummaryCard
              card={card}
              hasPets={hasPets}
              petNames={petNames}
              exporting={exporting}
              onEdit={() => {
                setSavedNotice(false);
                setLocalError(null);
                setEditing(true);
              }}
              onExportPdf={() => void handleExportPdf()}
              onActionError={(message) => setLocalError(message)}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
