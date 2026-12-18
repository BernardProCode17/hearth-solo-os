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
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyState, ScreenHeader, SelectableCard } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { completeOnboarding, getOnboardingErrorMessage } from "@/lib/onboarding";
import { cn } from "@/lib/cn";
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

const TOTAL_STEPS = 3;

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
 * 30-second 3-step wizard: home type → laundry → pets. Finishing persists
 * `home_profile`, runs the idempotent starter seeder, and lands on Today.
 */
export default function OnboardingScreen() {
  const { user, initializing } = useAuth();
  const { markCompleted } = useOnboarding();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState(1);
  const [homeType, setHomeType] = useState<HomeType>("apartment");
  const [laundrySetup, setLaundrySetup] = useState<LaundrySetup>("none");
  const [hasPets, setHasPets] = useState(false);
  const [pets, setPets] = useState<PetInfo[]>([]);
  const [petName, setPetName] = useState("");
  const [petSpecies, setPetSpecies] = useState<PetSpecies>("Cat");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
          description="Home Setup saves to your Hearth account. Sign in or create an account to run the 3-step wizard and seed your starter tasks and supplies."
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

  const handleFinish = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMessage(null);

    if (!user) {
      // Dev-only guest preview: the production path returns the sign-in state above.
      markCompleted();
      router.replace("/today");
      return;
    }

    try {
      await completeOnboarding(user.id, {
        homeType,
        laundrySetup,
        hasPets,
        pets: hasPets ? pets : [],
      });
      markCompleted();
      router.replace("/today");
    } catch (error) {
      setErrorMessage(getOnboardingErrorMessage(error));
      setSubmitting(false);
    }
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
        We&apos;ll add the right laundry tasks and supplies.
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
        Pets add daily care tasks and supplies.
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

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader
        title="Home Setup"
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
          {isGuestPreview ? (
            <View className="mb-4 flex-row items-start rounded-xl border border-warning bg-[#FEF3C7] px-3 py-2.5">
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
        </ScrollView>

        <View
          className="border-t border-border bg-surface px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          {errorMessage ? (
            <View className="mb-3 flex-row items-start rounded-xl border border-error bg-[#FEE2E2] px-3 py-2.5">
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
