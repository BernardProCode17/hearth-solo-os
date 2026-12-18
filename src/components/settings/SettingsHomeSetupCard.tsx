import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { QuickToggleRow } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { Card, InlineError } from "@/components/ui";
import {
  HOME_TYPE_OPTIONS,
  LAUNDRY_SETUP_OPTIONS,
  type HomePreferencesPatch,
} from "@/lib/settingsRules";
import { hearthTokens } from "@/theme/tokens";
import type { HomeProfileRow } from "@/types/contracts";

export type SettingsHomeSetupCardProps = {
  homeProfile: HomeProfileRow | null;
  signedIn: boolean;
  onUpdate: (patch: HomePreferencesPatch) => Promise<HomeProfileRow>;
};

/** Home Setup card: home type, laundry setup, and pets toggle (persist immediately). */
export function SettingsHomeSetupCard({
  homeProfile,
  signedIn,
  onUpdate,
}: SettingsHomeSetupCardProps) {
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const disabled = !signedIn || !homeProfile || savingKey !== null;
  const petNames = (homeProfile?.pets ?? [])
    .map((pet) => pet.name.trim())
    .filter((name) => name.length > 0);

  const savePatch = async (key: string, patch: HomePreferencesPatch) => {
    if (savingKey !== null) return;
    setError(null);
    setSavingKey(key);
    try {
      await onUpdate(patch);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your home setup.");
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <Card className="mt-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-semibold text-base text-text-primary">Home Setup</Text>
        {savingKey ? (
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
        ) : null}
      </View>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        Starter tasks and supplies were seeded during onboarding; updating these keeps your
        preferences current without re-seeding.
      </Text>

      {homeProfile ? (
        <>
          <OptionChipGroup
            label="Home type"
            options={HOME_TYPE_OPTIONS}
            value={homeProfile.home_type}
            onChange={(value) => void savePatch("home_type", { home_type: value })}
            disabled={disabled}
          />
          <OptionChipGroup
            label="Laundry setup"
            options={LAUNDRY_SETUP_OPTIONS}
            value={homeProfile.laundry_setup}
            onChange={(value) => void savePatch("laundry_setup", { laundry_setup: value })}
            disabled={disabled}
          />
          <QuickToggleRow
            label="I have pets"
            description="Shows the Pet care section on your Safety & ICE Card and PDF export."
            value={homeProfile.has_pets}
            onChange={(value) => void savePatch("has_pets", { has_pets: value })}
            disabled={disabled}
          />
          {homeProfile.has_pets && petNames.length > 0 ? (
            <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
              Pets on file: {petNames.join(", ")}
            </Text>
          ) : null}
        </>
      ) : (
        <Text className="mt-3 font-inter-regular text-sm text-text-secondary">
          {signedIn ? "Loading your home setup…" : "Sign in to edit your home setup."}
        </Text>
      )}

      {error ? <InlineError message={error} className="mt-3" onDismiss={() => setError(null)} /> : null}
    </Card>
  );
}
