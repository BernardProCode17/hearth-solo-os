import { useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { QuickToggleRow } from "@/components/quick-create/FormControls";
import { Card, EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { goBackOr } from "@/lib/navigation";
import { hearthTokens } from "@/theme/tokens";

/**
 * Profile sub-page (#13). Lives on the root Stack (tab bar hidden) and its
 * "< Settings" back link returns to Settings. The pet-care toggle persists
 * immediately to `home_profile.has_pets`; the remaining profile fields land in
 * [C10].
 */
export default function ProfileScreen() {
  const { user } = useAuth();
  const { profile, updateHasPets } = useOnboarding();
  const [savingPets, setSavingPets] = useState(false);
  const [petError, setPetError] = useState<string | null>(null);

  const hasPets = profile?.has_pets ?? false;

  const handleTogglePets = async (next: boolean) => {
    if (savingPets || !user) return;
    setPetError(null);
    setSavingPets(true);
    try {
      await updateHasPets(next);
    } catch (error) {
      setPetError(
        error instanceof Error ? error.message : "Could not update your pet care setting.",
      );
    } finally {
      setSavingPets(false);
    }
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Profile" backLabel="Settings" onBack={() => goBackOr("/settings")} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <Card>
          <View className="flex-row items-center justify-between">
            <Text className="font-inter-semibold text-base text-text-primary">Pet care</Text>
            {savingPets ? (
              <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
            ) : null}
          </View>
          <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
            Show a Pet care section on your Safety & ICE Card for feeding, medications, vet
            contact, and hiding spots.
          </Text>
          <QuickToggleRow
            label="I have pets"
            description="Adds pet care notes to your Safety & ICE Card and PDF export."
            value={hasPets}
            onChange={(next) => void handleTogglePets(next)}
            disabled={savingPets || !user}
          />
          <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
            {user
              ? "You can turn this on anytime — saved pet care notes stay stored if you switch it off."
              : "Sign in to change your pet care setting."}
          </Text>
          {petError ? <InlineError message={petError} className="mt-3" /> : null}
        </Card>

        <EmptyState
          icon="person-circle-outline"
          title="Profile details"
          description="Photo, name, email, phone, address, emergency default contact, and Save Changes land here in [C10]."
          className="mt-2"
        />
      </ScrollView>
    </View>
  );
}
