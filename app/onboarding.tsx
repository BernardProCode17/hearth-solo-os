import type { ComponentProps } from "react";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  QuickChoiceRow,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { EmptyState, ScreenHeader, SelectableCard } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { goBackOr } from "@/lib/navigation";
import { completeOnboarding, getOnboardingErrorMessage } from "@/lib/onboarding";
import {
  ONBOARDING_TOTAL_STEPS,
  TRANSPORT_TYPE_OPTIONS,
  buildOnboardingPreferencesDraft,
  buildOnboardingTransportDraft,
  buildSkippedOnboardingPreferences,
  isOnboardingReplayParam,
  toggleTransportType,
  validateOnboardingPreferences,
  validateOnboardingTransportDraft,
  type OnboardingPreferencesDraft,
  type OnboardingTransportDraft,
} from "@/lib/onboardingRules";
import { cn } from "@/lib/cn";
import { hearthTokens } from "@/theme/tokens";
import type { EnergyLevel, HomeType, LaundrySetup, PetInfo, WeekStart } from "@/types/contracts";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type ChoiceOption<T> = {
  value: T;
  label: string;
  description: string;
  icon: IoniconName;
};

type PetSpecies = "Cat" | "Dog" | "Other";

const TOTAL_STEPS = ONBOARDING_TOTAL_STEPS;

const ENERGY_OPTIONS: { value: EnergyLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const WEEK_START_OPTIONS: { value: WeekStart; label: string }[] = [
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
];

const HOME_TYPE_OPTIONS: ChoiceOption<HomeType>[] = [
  {
    value: "apartment",
    label: "Apartment",
    description: "Rented unit in a building",
    icon: "business-outline",
  },
  {
    value: "condo",
    label: "Condo",
    description: "Owned unit with strata fees",
    icon: "layers-outline",
  },
  {
    value: "house",
    label: "House",
    description: "Detached home with exterior upkeep",
    icon: "home-outline",
  },
  {
    value: "townhouse",
    label: "Townhouse",
    description: "Multi-level home with shared walls",
    icon: "grid-outline",
  },
  {
    value: "other",
    label: "Other",
    description: "Something else — we'll keep it general",
    icon: "ellipsis-horizontal-circle-outline",
  },
];

const LAUNDRY_OPTIONS: ChoiceOption<LaundrySetup>[] = [
  {
    value: "in_unit",
    label: "In my unit",
    description: "Washer and dryer inside your home",
    icon: "shirt-outline",
  },
  {
    value: "in_building",
    label: "In my building",
    description: "Shared laundry room in the building",
    icon: "business-outline",
  },
  {
    value: "shared_laundromat",
    label: "Shared laundromat",
    description: "Laundromat or drop-off nearby",
    icon: "storefront-outline",
  },
  {
    value: "none",
    label: "No laundry here",
    description: "Wash elsewhere or use a service",
    icon: "close-circle-outline",
  },
];

const PET_SPECIES: PetSpecies[] = ["Cat", "Dog", "Other"];

/**
 * Onboarding (#1) — Home Setup.
 * 6-step wizard: home type → laundry → pets → vehicles & transport → routine
 * (default energy + week start) → optional budget & quiet hours (skippable).
 * Finishing persists `home_profile`, the transport answer on `profiles`
 * (`has_transport` / `transport_types`, v1.3.1), runs the idempotent starter
 * seeder, and lands on Today. Settings can replay the wizard at
 * `/onboarding?replay=1`: existing answers are prefilled, Cancel returns to
 * Settings, and finishing skips re-seeding.
 */
export default function OnboardingScreen() {
  const { user, initializing } = useAuth();
  const { markCompleted, profile: homeProfile } = useOnboarding();
  const { profile: accountProfile } = useSafety();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ replay?: string }>();
  const replayParam = Array.isArray(params.replay) ? params.replay[0] : params.replay;
  const isReplay = isOnboardingReplayParam(replayParam);

  const [step, setStep] = useState(1);
  const [homeType, setHomeType] = useState<HomeType>(() =>
    isReplay && homeProfile ? homeProfile.home_type : "apartment",
  );
  const [laundrySetup, setLaundrySetup] = useState<LaundrySetup>(() =>
    isReplay && homeProfile ? homeProfile.laundry_setup : "none",
  );
  const [hasPets, setHasPets] = useState(() =>
    isReplay && homeProfile ? homeProfile.has_pets : false,
  );
  const [pets, setPets] = useState<PetInfo[]>(() =>
    isReplay && homeProfile ? homeProfile.pets : [],
  );
  const [petName, setPetName] = useState("");
  const [petSpecies, setPetSpecies] = useState<PetSpecies>("Cat");
  const [transport, setTransport] = useState<OnboardingTransportDraft>(() =>
    buildOnboardingTransportDraft(isReplay ? accountProfile : null),
  );
  const [prefs, setPrefs] = useState<OnboardingPreferencesDraft>(() =>
    buildOnboardingPreferencesDraft(isReplay ? homeProfile : null),
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const updatePrefs = <K extends keyof OnboardingPreferencesDraft>(
    key: K,
    value: OnboardingPreferencesDraft[K],
  ) => {
    setPrefs((current) => ({ ...current, [key]: value }));
  };

  if (initializing) {
    return (
      <View className="flex-1 bg-surface-secondary">
        <ScreenHeader title="Home Setup" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={hearthTokens.colors.primary} />
        </View>
      </View>
    );
  }

  if (!user && !__DEV__) {
    return (
      <View className="flex-1 bg-surface-secondary">
        <ScreenHeader title="Home Setup" />
        <EmptyState
          icon="lock-closed-outline"
          title="Sign in to save your setup"
          description="Home Setup saves to your Hearth account. Sign in or create an account to run the quick setup wizard and seed your starter tasks."
          actionLabel="Sign in"
          onAction={() => router.replace("/sign-in")}
          className="flex-1"
        />
      </View>
    );
  }

  // Reachable without a session only in `__DEV__` (guest preview from /sign-in).
  const isGuestPreview = !user;

  const handleAddPet = () => {
    const trimmedName = petName.trim();
    const name = trimmedName.length > 0 ? trimmedName : petSpecies;
    setPets((current) => [...current, { name, species: petSpecies, care_notes: null }]);
    setPetName("");
  };

  const handleRemovePet = (index: number) => {
    setPets((current) => current.filter((_, currentIndex) => currentIndex !== index));
  };

  const handleNext = () => {
    if (submitting) return;
    setErrorMessage(null);
    setStep((current) => Math.min(TOTAL_STEPS, current + 1));
  };

  const handleBack = () => {
    if (submitting) return;
    setErrorMessage(null);
    setStep((current) => Math.max(1, current - 1));
  };

  const finishOnboarding = async (skipOptional: boolean) => {
    if (submitting) return;
    setErrorMessage(null);

    if (!user) {
      // Dev-only guest preview: the production path returns the sign-in state above.
      markCompleted();
      router.replace("/today");
      return;
    }

    const transportResult = validateOnboardingTransportDraft(transport);
    if (!transportResult.ok) {
      setErrorMessage(transportResult.error);
      return;
    }

    const preferencesResult = skipOptional
      ? {
          ok: true as const,
          payload: buildSkippedOnboardingPreferences(prefs.defaultEnergy, prefs.weekStartsOn),
        }
      : validateOnboardingPreferences(prefs);
    if (!preferencesResult.ok) {
      setErrorMessage(preferencesResult.error);
      return;
    }

    setSubmitting(true);
    try {
      await completeOnboarding(
        user.id,
        {
          homeType,
          laundrySetup,
          hasPets,
          pets: hasPets ? pets : [],
        },
        preferencesResult.payload,
        { seed: !isReplay, transport: transportResult.payload },
      );
      markCompleted();
      router.replace("/today");
    } catch (error) {
      setErrorMessage(getOnboardingErrorMessage(error));
      setSubmitting(false);
    }
  };

  const handleFinish = () => {
    void finishOnboarding(false);
  };

  const handleSkipOptional = () => {
    void finishOnboarding(true);
  };

  const renderHomeTypeStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">
        What kind of home do you live in?
      </Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        This tunes your starter maintenance tasks.
      </Text>
      <View className="mt-5 gap-3">
        {HOME_TYPE_OPTIONS.map((option) => (
          <SelectableCard
            key={option.value}
            label={option.label}
            description={option.description}
            icon={option.icon}
            selected={homeType === option.value}
            onPress={() => setHomeType(option.value)}
          />
        ))}
      </View>
    </View>
  );

  const renderLaundryStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">
        How do you do laundry?
      </Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        We&apos;ll add the right laundry tasks.
      </Text>
      <View className="mt-5 gap-3">
        {LAUNDRY_OPTIONS.map((option) => (
          <SelectableCard
            key={option.value}
            label={option.label}
            description={option.description}
            icon={option.icon}
            selected={laundrySetup === option.value}
            onPress={() => setLaundrySetup(option.value)}
          />
        ))}
      </View>
    </View>
  );

  const renderPetsStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Do you have any pets?</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Pets add daily care tasks.
      </Text>
      <View className="mt-5 gap-3">
        <SelectableCard
          label="No pets"
          description="Just me at home"
          icon="home-outline"
          selected={!hasPets}
          onPress={() => setHasPets(false)}
        />
        <SelectableCard
          label="I have pets"
          description="Cats, dogs, or other companions"
          icon="paw-outline"
          selected={hasPets}
          onPress={() => setHasPets(true)}
        />
      </View>

      {hasPets ? (
        <View className="mt-5">
          {pets.length > 0 ? (
            <View className="mb-3 gap-2">
              {pets.map((pet, index) => (
                <View
                  key={`${pet.name}-${pet.species}-${index}`}
                  className="flex-row items-center rounded-2xl border border-border bg-surface px-4 py-3"
                >
                  <Ionicons
                    name="paw-outline"
                    size={18}
                    color={hearthTokens.colors.textSecondary}
                  />
                  <Text className="ml-3 flex-1 font-inter-semibold text-base text-text-primary">
                    {pet.name === pet.species ? pet.species : `${pet.name} · ${pet.species}`}
                  </Text>
                  <Pressable
                    onPress={() => handleRemovePet(index)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${pet.name}`}
                    className="active:opacity-70"
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={22}
                      color={hearthTokens.colors.textSecondary}
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          <View className="rounded-2xl border border-border bg-surface p-4">
            <Text className="font-inter-medium text-sm text-text-secondary">Add a pet</Text>
            <TextInput
              value={petName}
              onChangeText={setPetName}
              placeholder="Name (optional)"
              placeholderTextColor={hearthTokens.colors.textSecondary}
              accessibilityLabel="Pet name"
              returnKeyType="done"
              onSubmitEditing={handleAddPet}
              className="mt-2 rounded-xl border border-border bg-surface-secondary px-3 py-2.5 font-inter-regular text-base text-text-primary"
            />
            <Text className="mt-3 font-inter-medium text-sm text-text-secondary">Species</Text>
            <View className="mt-2 flex-row gap-2">
              {PET_SPECIES.map((species) => {
                const selected = petSpecies === species;
                return (
                  <Pressable
                    key={species}
                    onPress={() => setPetSpecies(species)}
                    accessibilityRole="button"
                    accessibilityLabel={species}
                    accessibilityState={{ selected }}
                    className={cn(
                      "rounded-full border px-4 py-1.5 active:opacity-80",
                      selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                    )}
                  >
                    <Text
                      className={cn(
                        "font-inter-semibold text-sm",
                        selected ? "text-primary" : "text-text-secondary",
                      )}
                    >
                      {species}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={handleAddPet}
              accessibilityRole="button"
              accessibilityLabel="Add pet"
              className="mt-4 flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-4 py-2.5 active:opacity-80"
            >
              <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
              <Text className="ml-1 font-inter-semibold text-sm text-primary">Add pet</Text>
            </Pressable>
          </View>

          {pets.length === 0 ? (
            <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
              Adding a species tailors tasks like litter box duty or dog walks. You can add more
              pets anytime.
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const renderTransportStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">
        Do you own a vehicle or transport?
      </Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Car, bike, scooter, motorcycle — we&apos;ll unlock Vehicles in More to track insurance,
        registration, and service dates.
      </Text>
      <View className="mt-5 gap-3">
        <SelectableCard
          label="No transport"
          description="Nothing to track right now"
          icon="walk-outline"
          selected={!transport.hasTransport}
          onPress={() => setTransport({ hasTransport: false, transportTypes: [] })}
        />
        <SelectableCard
          label="I own a vehicle or transport"
          description="Unlocks the Vehicles tracker in More"
          icon="car-outline"
          selected={transport.hasTransport}
          onPress={() => setTransport((current) => ({ ...current, hasTransport: true }))}
        />
      </View>

      {transport.hasTransport ? (
        <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
          <Text className="font-inter-medium text-sm text-text-secondary">
            What do you use? (choose all that apply)
          </Text>
          <View className="mt-2 flex-row flex-wrap gap-2">
            {TRANSPORT_TYPE_OPTIONS.map((option) => {
              const selected = transport.transportTypes.includes(option.value);
              return (
                <Pressable
                  key={option.value}
                  onPress={() =>
                    setTransport((current) => ({
                      ...current,
                      transportTypes: toggleTransportType(current.transportTypes, option.value),
                    }))
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Transport: ${option.label}`}
                  className={cn(
                    "rounded-full border px-4 py-1.5 active:opacity-80",
                    selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                  )}
                >
                  <Text
                    className={cn(
                      "font-inter-semibold text-sm",
                      selected ? "text-primary" : "text-text-secondary",
                    )}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
            You can change this anytime in Settings → Profile.
          </Text>
        </View>
      ) : null}
    </View>
  );

  const renderRoutineStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">
        How do you usually tackle chores?
      </Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Sets your default task energy and calendar week start — change either anytime in Settings.
      </Text>
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickChoiceRow
          label="Usual energy for chores"
          options={ENERGY_OPTIONS}
          value={prefs.defaultEnergy}
          onChange={(value) => updatePrefs("defaultEnergy", value)}
        />
        <QuickChoiceRow
          label="Start my week on"
          options={WEEK_START_OPTIONS}
          value={prefs.weekStartsOn}
          onChange={(value) => updatePrefs("weekStartsOn", value)}
        />
      </View>
    </View>
  );

  const renderBudgetStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Budget and quiet hours</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Optional — skip anything you&apos;d rather set later in Settings.
      </Text>
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickTextField
          label="Monthly income (CAD)"
          value={prefs.monthlyIncome}
          onChangeText={(value) => updatePrefs("monthlyIncome", value)}
          placeholder="e.g. 3200 (optional)"
          keyboardType="decimal-pad"
          autoCapitalize="none"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Used for your Budget summary. Leave it blank to add it later.
        </Text>
        <QuickToggleRow
          label="Quiet hours"
          description="Keeps the daily digest calm overnight (no notifications)."
          value={prefs.quietHoursEnabled}
          onChange={(value) => updatePrefs("quietHoursEnabled", value)}
        />
        {prefs.quietHoursEnabled ? (
          <View className="flex-row gap-3">
            <View className="flex-1">
              <QuickTextField
                label="Start (HH:MM)"
                value={prefs.quietHoursStart}
                onChangeText={(value) => updatePrefs("quietHoursStart", value)}
                placeholder="22:00"
                autoCapitalize="none"
              />
            </View>
            <View className="flex-1">
              <QuickTextField
                label="End (HH:MM)"
                value={prefs.quietHoursEnd}
                onChangeText={(value) => updatePrefs("quietHoursEnd", value)}
                placeholder="07:00"
                autoCapitalize="none"
              />
            </View>
          </View>
        ) : null}
      </View>
      <Pressable
        onPress={handleSkipOptional}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Skip optional budget and quiet hours"
        className="mt-4 items-center py-2 active:opacity-70"
      >
        <Text className="font-inter-medium text-sm text-text-secondary">
          Skip for now — use defaults
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader
        title="Home Setup"
        backLabel={isReplay ? "Cancel" : undefined}
        onBack={isReplay ? () => goBackOr("/settings") : undefined}
        right={
          <Text className="font-inter-medium text-sm text-text-secondary">
            Step {step} of {TOTAL_STEPS}
          </Text>
        }
      />
      <View className="flex-row gap-1.5 bg-surface px-4 pb-4">
        {Array.from({ length: TOTAL_STEPS }, (_, index) => (
          <View
            key={index}
            className={cn("h-1.5 flex-1 rounded-full", index < step ? "bg-primary" : "bg-border")}
          />
        ))}
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isReplay ? (
            <View className="mb-4 flex-row items-start rounded-xl border border-primary bg-primary-soft px-3 py-2.5">
              <Ionicons name="refresh-outline" size={16} color={hearthTokens.colors.primary} />
              <Text className="ml-2 flex-1 font-inter-medium text-xs text-primary">
                Replay mode — finishing re-saves your Home Setup. Starter tasks are not re-seeded.
              </Text>
            </View>
          ) : null}
          {isGuestPreview ? (
            <View className="mb-4 flex-row items-start rounded-xl border border-warning bg-warning-soft px-3 py-2.5">
              <Ionicons name="construct-outline" size={16} color={hearthTokens.colors.warning} />
              <Text className="ml-2 flex-1 font-inter-medium text-xs text-warning">
                Dev preview — selections won&apos;t be saved to Supabase. Sign in to persist your
                home setup.
              </Text>
            </View>
          ) : null}
          {step === 1 ? renderHomeTypeStep() : null}
          {step === 2 ? renderLaundryStep() : null}
          {step === 3 ? renderPetsStep() : null}
          {step === 4 ? renderTransportStep() : null}
          {step === 5 ? renderRoutineStep() : null}
          {step === 6 ? renderBudgetStep() : null}
        </ScrollView>

        <View
          className="border-t border-border bg-surface px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          {errorMessage ? (
            <View className="mb-3 flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
              <Ionicons name="alert-circle-outline" size={18} color={hearthTokens.colors.error} />
              <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <View className="flex-row gap-3">
            {step > 1 ? (
              <Pressable
                onPress={handleBack}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Previous step"
                className="items-center justify-center rounded-xl border border-border-strong bg-surface px-5 py-3 active:opacity-80"
              >
                <Text className="font-inter-semibold text-base text-text-primary">Back</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={step < TOTAL_STEPS ? handleNext : handleFinish}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel={step < TOTAL_STEPS ? "Next step" : "Finish setup"}
              className={cn(
                "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
                submitting && "opacity-70",
              )}
            >
              {submitting ? (
                <ActivityIndicator color={hearthTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-base text-white">
                  {step < TOTAL_STEPS ? "Next" : "Finish setup"}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
