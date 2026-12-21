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
import { DropdownField } from "@/components/settings/DropdownField";
import { EmptyState, ScreenHeader, SelectableCard } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { useDigest } from "@/context/DigestContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { goBackOr } from "@/lib/navigation";
import { completeOnboarding, getOnboardingErrorMessage } from "@/lib/onboarding";
import {
  DEFAULT_REMINDER_TIME,
  ONBOARDING_TOTAL_STEPS,
  TRANSPORT_TYPE_OPTIONS,
  buildOnboardingFundsDraft,
  buildOnboardingLocationDraft,
  buildOnboardingRhythmDraft,
  buildOnboardingTransportDraft,
  buildOnboardingYouHomeDraft,
  getOnboardingTaxPresetLabel,
  isOnboardingReplayParam,
  toggleTransportType,
  validateOnboardingFundsDraft,
  validateOnboardingLocationDraft,
  validateOnboardingRhythmDraft,
  validateOnboardingTransportDraft,
  validateOnboardingYouHomeDraft,
  type OnboardingFundsDraft,
  type OnboardingLocationDraft,
  type OnboardingProfilePatch,
  type OnboardingRhythmDraft,
  type OnboardingTransportDraft,
  type OnboardingYouHomeDraft,
} from "@/lib/onboardingRules";
import { DEFAULT_COUNTRY_CODE, getRegionOptions } from "@/lib/taxPresets";
import { hearthTokens } from "@/theme/tokens";
import type { HomeType, LaundrySetup, PetInfo } from "@/types/contracts";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type ChoiceOption<T> = {
  value: T;
  label: string;
  description: string;
  icon: IoniconName;
};

type PetSpecies = "Cat" | "Dog" | "Other";

const TOTAL_STEPS = ONBOARDING_TOTAL_STEPS;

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

const LAUNDRY_CHOICES: { value: LaundrySetup; label: string }[] = [
  { value: "in_unit", label: "In my unit" },
  { value: "in_building", label: "In my building" },
  { value: "shared_laundromat", label: "Shared laundromat" },
  { value: "none", label: "No laundry here" },
];

/** Province/territory dropdown shows the full name only (e.g. "British Columbia"). */
const REGION_OPTIONS = getRegionOptions(DEFAULT_COUNTRY_CODE).map((option) => ({
  value: option.value,
  label: option.name,
}));

const PET_SPECIES: PetSpecies[] = ["Cat", "Dog", "Other"];

/**
 * Onboarding (#1, v1.5 UI 3) — five-step Home Setup:
 * 1) You & Home (first name, home type, laundry) · 2) Location & Auto-Tax
 * (street, unit, city, province → Canada tax preset) · 3) Funds & Work
 * (Current Funds starting balance + optional primary job toggle) ·
 * 4) Pets & Transport (unlocks Pet Care + Vehicles) · 5) Daily Rhythm
 * (quiet hours + morning reminder time → "Enter Today").
 * Writes existing `home_profile` + `profiles` columns only; replay mode
 * (`/onboarding?replay=1`) prefills every step and skips re-seeding.
 */
export default function OnboardingScreen() {
  const { user, initializing } = useAuth();
  const { markCompleted, profile: homeProfile } = useOnboarding();
  const { profile: accountProfile, refresh: refreshAccountProfile } = useSafety();
  const { refresh: refreshBudget } = useBudget();
  const { digestHour, setDigestHour } = useDigest();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ replay?: string }>();
  const replayParam = Array.isArray(params.replay) ? params.replay[0] : params.replay;
  const isReplay = isOnboardingReplayParam(replayParam);

  const [step, setStep] = useState(1);
  const [youHome, setYouHome] = useState<OnboardingYouHomeDraft>(() =>
    buildOnboardingYouHomeDraft(isReplay ? homeProfile : null, isReplay ? accountProfile : null),
  );
  const [location, setLocation] = useState<OnboardingLocationDraft>(() =>
    buildOnboardingLocationDraft(isReplay ? accountProfile : null),
  );
  const [funds, setFunds] = useState<OnboardingFundsDraft>(() =>
    buildOnboardingFundsDraft(isReplay ? accountProfile : null),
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
  const [rhythm, setRhythm] = useState<OnboardingRhythmDraft>(() =>
    buildOnboardingRhythmDraft(isReplay ? homeProfile : null, isReplay ? digestHour : null),
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const updateRhythm = <K extends keyof OnboardingRhythmDraft>(
    key: K,
    value: OnboardingRhythmDraft[K],
  ) => {
    setRhythm((current) => ({ ...current, [key]: value }));
  };

  if (initializing) {
    return (
      <View className="flex-1 bg-canvas">
        <ScreenHeader title="Home Setup" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={hearthTokens.colors.primary} />
        </View>
      </View>
    );
  }

  if (!user && !__DEV__) {
    return (
      <View className="flex-1 bg-canvas">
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

    const youHomeResult = validateOnboardingYouHomeDraft(youHome);
    if (!youHomeResult.ok) {
      setErrorMessage(youHomeResult.error);
      return;
    }
    const locationResult = validateOnboardingLocationDraft(location);
    if (!locationResult.ok) {
      setErrorMessage(locationResult.error);
      return;
    }
    const fundsResult = validateOnboardingFundsDraft(funds);
    if (!fundsResult.ok) {
      setErrorMessage(fundsResult.error);
      return;
    }
    const transportResult = validateOnboardingTransportDraft(transport);
    if (!transportResult.ok) {
      setErrorMessage(transportResult.error);
      return;
    }

    const rhythmResult = skipOptional
      ? {
          ok: true as const,
          payload: {
            quiet_hours_start: null,
            quiet_hours_end: null,
            reminderHour: Number(DEFAULT_REMINDER_TIME.slice(0, 2)) || 9,
          },
        }
      : validateOnboardingRhythmDraft(rhythm);
    if (!rhythmResult.ok) {
      setErrorMessage(rhythmResult.error);
      return;
    }

    const profilePatch: OnboardingProfilePatch = {
      ...locationResult.payload,
      current_funds: fundsResult.currentFunds,
    };
    if (youHomeResult.firstName.length > 0) {
      profilePatch.full_name = youHomeResult.firstName;
    }

    setSubmitting(true);
    try {
      await completeOnboarding(
        user.id,
        {
          homeType: youHome.homeType,
          laundrySetup: youHome.laundrySetup,
          hasPets,
          pets: hasPets ? pets : [],
        },
        {
          default_energy: homeProfile?.default_energy ?? "medium",
          week_starts_on: homeProfile?.week_starts_on ?? "sunday",
          monthly_income: homeProfile?.monthly_income ?? 0,
          quiet_hours_start: rhythmResult.payload.quiet_hours_start,
          quiet_hours_end: rhythmResult.payload.quiet_hours_end,
        },
        { seed: !isReplay, transport: transportResult.payload, profilePatch },
      );
      if (rhythmResult.payload.reminderHour !== digestHour) {
        await setDigestHour(rhythmResult.payload.reminderHour);
      }
      // Refresh shared profile state so Today shows the new name/avatar/funds.
      void refreshAccountProfile();
      void refreshBudget();
      markCompleted();
      if (funds.hasPrimaryJob) {
        // Opens the Job form once (Work opens it for accounts with no jobs yet).
        router.replace({ pathname: "/work", params: { log: "1" } });
      } else {
        router.replace("/today");
      }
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

  const renderYouHomeStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">You &amp; home</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        A quick hello, then the basics about your place.
      </Text>
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickTextField
          label="First name (optional)"
          value={youHome.firstName}
          onChangeText={(value) => setYouHome((current) => ({ ...current, firstName: value }))}
          placeholder="e.g. Alex"
          autoCapitalize="words"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Used for your greeting on Today. Leave blank to keep your account name.
        </Text>
      </View>

      <Text className="mt-5 font-inter-medium text-sm text-text-secondary">Home type</Text>
      <View className="mt-2 gap-3">
        {HOME_TYPE_OPTIONS.map((option) => (
          <SelectableCard
            key={option.value}
            label={option.label}
            description={option.description}
            icon={option.icon}
            selected={youHome.homeType === option.value}
            onPress={() => setYouHome((current) => ({ ...current, homeType: option.value }))}
          />
        ))}
      </View>

      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickChoiceRow
          label="Laundry setup"
          options={LAUNDRY_CHOICES}
          value={youHome.laundrySetup}
          onChange={(value) => setYouHome((current) => ({ ...current, laundrySetup: value }))}
        />
      </View>
    </View>
  );

  const renderLocationStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Location &amp; auto-tax</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Your province sets the tax preset used by Budget → Purchases and ExIn. Everything here is
        optional.
      </Text>
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickTextField
          label="Street address (optional)"
          value={location.street}
          onChangeText={(value) => setLocation((current) => ({ ...current, street: value }))}
          placeholder="e.g. 123 Main St"
        />
        <QuickTextField
          label="Unit / apartment (optional)"
          value={location.unit}
          onChangeText={(value) => setLocation((current) => ({ ...current, unit: value }))}
          placeholder="e.g. Unit 4B"
        />
        <QuickTextField
          label="City (optional)"
          value={location.city}
          onChangeText={(value) => setLocation((current) => ({ ...current, city: value }))}
          placeholder="e.g. Vancouver"
        />
        <DropdownField
          label="Province / territory"
          value={location.regionCode}
          options={REGION_OPTIONS}
          onChange={(value) => setLocation((current) => ({ ...current, regionCode: value }))}
          placeholder="Select a province or territory"
        />
        <View className="mt-3 flex-row items-start rounded-xl bg-primary-soft px-3 py-2.5">
          <Ionicons name="pricetag-outline" size={14} color={hearthTokens.colors.primary} />
          <Text className="ml-2 flex-1 font-inter-medium text-xs text-primary">
            Auto-tax preset: {getOnboardingTaxPresetLabel(location.regionCode)}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderFundsStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Funds &amp; work</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Both are optional — you can change either anytime.
      </Text>
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickTextField
          label="Current Funds starting balance (CAD)"
          value={funds.currentFunds}
          onChangeText={(value) => setFunds((current) => ({ ...current, currentFunds: value }))}
          placeholder="e.g. 1200 (optional)"
          keyboardType="decimal-pad"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          The money you have on hand right now — used by Budget → Fund. Leave blank for 0.
        </Text>
        <QuickToggleRow
          label="I have a primary job"
          description="We'll open Work & Income next so you can add your job and start logging shifts."
          value={funds.hasPrimaryJob}
          onChange={(value) => setFunds((current) => ({ ...current, hasPrimaryJob: value }))}
        />
      </View>
    </View>
  );

  const renderPetsTransportStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Pets &amp; transport</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        These unlock Pet Care (inside Safety &amp; ICE Card) and Vehicles in More.
      </Text>

      <Text className="mt-5 font-inter-medium text-sm text-text-secondary">Do you have any pets?</Text>
      <View className="mt-2 gap-3">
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
        <View className="mt-4">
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
        </View>
      ) : null}

      <Text className="mt-5 font-inter-medium text-sm text-text-secondary">
        Do you own a vehicle or transport?
      </Text>
      <View className="mt-2 gap-3">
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
        <View className="mt-4 rounded-2xl border border-border bg-surface p-4">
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

  const renderRhythmStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Daily rhythm</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Optional — quiet hours keep notifications calm overnight, and the morning reminder sets your
        daily digest time.
      </Text>
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickToggleRow
          label="Quiet hours"
          description="Keeps the daily digest calm overnight (no notifications)."
          value={rhythm.quietHoursEnabled}
          onChange={(value) => updateRhythm("quietHoursEnabled", value)}
        />
        {rhythm.quietHoursEnabled ? (
          <View className="flex-row gap-3">
            <View className="flex-1">
              <QuickTextField
                label="Start (HH:MM)"
                value={rhythm.quietHoursStart}
                onChangeText={(value) => updateRhythm("quietHoursStart", value)}
                placeholder="22:00"
                autoCapitalize="none"
              />
            </View>
            <View className="flex-1">
              <QuickTextField
                label="End (HH:MM)"
                value={rhythm.quietHoursEnd}
                onChangeText={(value) => updateRhythm("quietHoursEnd", value)}
                placeholder="07:00"
                autoCapitalize="none"
              />
            </View>
          </View>
        ) : null}
        <QuickTextField
          label="Morning reminder time (HH:MM)"
          value={rhythm.reminderTime}
          onChangeText={(value) => updateRhythm("reminderTime", value)}
          placeholder={DEFAULT_REMINDER_TIME}
          autoCapitalize="none"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Used for the daily digest reminder on this device — change it anytime in Settings.
        </Text>
      </View>
      <Pressable
        onPress={handleSkipOptional}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Skip optional daily rhythm settings"
        className="mt-4 items-center py-2 active:opacity-70"
      >
        <Text className="font-inter-medium text-sm text-text-secondary">
          Skip for now — use defaults
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View className="flex-1 bg-canvas">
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
          {step === 1 ? renderYouHomeStep() : null}
          {step === 2 ? renderLocationStep() : null}
          {step === 3 ? renderFundsStep() : null}
          {step === 4 ? renderPetsTransportStep() : null}
          {step === 5 ? renderRhythmStep() : null}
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
              accessibilityLabel={step < TOTAL_STEPS ? "Next step" : "Enter Today"}
              className={cn(
                "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
                submitting && "opacity-70",
              )}
            >
              {submitting ? (
                <ActivityIndicator color={hearthTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-base text-white">
                  {step < TOTAL_STEPS ? "Next" : "Enter Today"}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

