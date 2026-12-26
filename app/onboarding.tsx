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
import { LegalFooterLinks } from "@/components/legal/LegalFooterLinks";
import { DropdownField } from "@/components/settings/DropdownField";
import { EmptyState, ScreenHeader, SelectableCard, TimeField } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useBudget } from "@/context/BudgetContext";
import { useDigest } from "@/context/DigestContext";
import { useLanguage } from "@/context/LanguageContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { LANGUAGES } from "@/i18n";
import { cn } from "@/lib/cn";
import { trackOnboardingCompleted } from "@/lib/analytics";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import { completeOnboarding, getOnboardingErrorMessage } from "@/lib/onboarding";
import {
  ONBOARDING_TOTAL_STEPS,
  TRANSPORT_TYPE_OPTIONS,
  buildOnboardingLocationDraft,
  buildOnboardingMoneyDraft,
  buildOnboardingRhythmDraft,
  buildOnboardingTransportDraft,
  buildOnboardingYouHomeDraft,
  buildSkippedOnboardingRhythmPayload,
  isOnboardingReplayParam,
  toggleTransportType,
  validateOnboardingLocationDraft,
  validateOnboardingMoneyDraft,
  validateOnboardingRhythmDraft,
  validateOnboardingTransportDraft,
  validateOnboardingYouHomeDraft,
  type OnboardingLocationDraft,
  type OnboardingMoneyDraft,
  type OnboardingProfilePatch,
  type OnboardingRhythmDraft,
  type OnboardingTransportDraft,
  type OnboardingYouHomeDraft,
} from "@/lib/onboardingRules";
import { DEFAULT_COUNTRY_CODE, getRegionOptions } from "@/lib/taxPresets";
import { keepwellTokens } from "@/theme/tokens";
import type { HomeType, LaundrySetup, PetInfo } from "@/types/contracts";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type ChoiceOption<T> = {
  value: T;
  label: string;
  description: string;
  icon: IoniconName;
};

type PetSpecies = "Cat" | "Dog" | "Other";
type FinishTarget = "today" | "work" | "lease";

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
 * Onboarding (#1, v1.6.0) — five-step Home Setup:
 * 1) You (preferred name → `profiles.preferred_name`, province + city → auto-tax,
 *    home type) · 2) Home, pets & transport (laundry, pets, transport) ·
 * 3) Money basics (monthly take-home income, Current Funds, ONE recurring bill
 *    → `budget_bills`) · 4) Rhythm & reminders (morning reminder ON by default +
 *    quiet hours; the OS permission prompt fires when finishing) · 5) Almost
 *    done (summary + optional deep-links to Work and Lease, then Enter Today).
 * Writes existing `home_profile` / `profiles` / `budget_bills` columns plus
 * `profiles.preferred_name` (migration 017); replay mode (`/onboarding?replay=1`)
 * prefills every step and never inserts a bill. v1.6.1 (QA batch 1): onboarding
 * no longer seeds starter sample data for real accounts.
 */
export default function OnboardingScreen() {
  const { user, initializing, pendingConfirmationEmail } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { markCompleted, profile: homeProfile } = useOnboarding();
  const { profile: accountProfile, refresh: refreshAccountProfile } = useSafety();
  const { refresh: refreshBudget } = useBudget();
  const {
    digestHour,
    enabled: digestEnabled,
    supported: digestSupported,
    setDigestHour,
    setEnabled: setDigestEnabled,
  } = useDigest();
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
  const [money, setMoney] = useState<OnboardingMoneyDraft>(() =>
    buildOnboardingMoneyDraft(isReplay ? accountProfile : null, isReplay ? homeProfile : null),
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
    buildOnboardingRhythmDraft(
      isReplay ? homeProfile : null,
      isReplay ? digestHour : null,
      isReplay ? digestEnabled : true,
    ),
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const updateMoney = <K extends keyof OnboardingMoneyDraft>(
    key: K,
    value: OnboardingMoneyDraft[K],
  ) => {
    setMoney((current) => ({ ...current, [key]: value }));
  };

  const updateRhythm = <K extends keyof OnboardingRhythmDraft>(
    key: K,
    value: OnboardingRhythmDraft[K],
  ) => {
    setRhythm((current) => ({ ...current, [key]: value }));
  };

  if (initializing) {
    return (
      <View className="flex-1 bg-canvas">
        <ScreenHeader title={t("onboarding.title")} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={keepwellTokens.colors.primary} />
        </View>
      </View>
    );
  }

  // Reachable without a session in `__DEV__` (guest preview from /sign-in) or
  // while a sign-up is waiting on email confirmation (v1.6.1 preview mode —
  // nothing is written to Supabase until a real session exists).
  if (!user && !__DEV__ && !pendingConfirmationEmail) {
    return (
      <View className="flex-1 bg-canvas">
        <ScreenHeader title={t("onboarding.title")} />
        <EmptyState
          icon="lock-closed-outline"
          title={t("onboarding.signInToSaveTitle")}
          description={t("onboarding.signInToSaveDesc")}
          actionLabel={t("onboarding.signIn")}
          onAction={() => router.replace("/sign-in")}
          className="flex-1"
        />
      </View>
    );
  }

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
    // v1.11.0: leaving step 1 confirms the pre-selected (device) language as an
    // explicit preference — persisted to AsyncStorage now and to
    // `profiles.language_code` when the wizard finishes.
    if (step === 1) setLanguage(language);
    setStep((current) => Math.min(TOTAL_STEPS, current + 1));
  };

  const handleBack = () => {
    if (submitting) return;
    setErrorMessage(null);
    setStep((current) => Math.max(1, current - 1));
  };
  const routeToTarget = (target: FinishTarget) => {
    if (target === "work") {
      router.replace({ pathname: "/work", params: { log: "1" } });
      return;
    }
    if (target === "lease") {
      router.replace("/lease");
      return;
    }
    router.replace("/today");
  };

  const finishOnboarding = async (target: FinishTarget, skipOptional: boolean) => {
    if (submitting) return;
    setErrorMessage(null);

    if (!user) {
      // Preview mode (__DEV__ guest preview or email-confirmation pending):
      // writes nothing to Supabase; the production path returns the sign-in state above.
      markCompleted();
      routeToTarget(target);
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
    const moneyResult = validateOnboardingMoneyDraft(money);
    if (!moneyResult.ok) {
      setErrorMessage(moneyResult.error);
      return;
    }
    const transportResult = validateOnboardingTransportDraft(transport);
    if (!transportResult.ok) {
      setErrorMessage(transportResult.error);
      return;
    }

    const rhythmResult = skipOptional
      ? { ok: true as const, payload: buildSkippedOnboardingRhythmPayload(rhythm.reminderTime) }
      : validateOnboardingRhythmDraft(rhythm);
    if (!rhythmResult.ok) {
      setErrorMessage(rhythmResult.error);
      return;
    }

    const profilePatch: OnboardingProfilePatch = {
      ...locationResult.payload,
      current_funds: moneyResult.payload.currentFunds,
      preferred_name: youHomeResult.preferredName,
      language_code: language,
    };
    const reminderHour = rhythmResult.payload.reminderHour;
    const wantsReminder = rhythmResult.payload.reminderEnabled && digestSupported;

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
          monthly_income: moneyResult.payload.monthlyIncome,
          quiet_hours_start: rhythmResult.payload.quiet_hours_start,
          quiet_hours_end: rhythmResult.payload.quiet_hours_end,
        },
        {
          transport: transportResult.payload,
          profilePatch,
          bill: isReplay ? null : moneyResult.payload.bill,
        },
      );
      if (reminderHour !== digestHour) {
        await setDigestHour(reminderHour);
      }
      if (digestSupported) {
        // Reminder is ON by default: `setEnabled(true)` asks the OS notification
        // permission on native (a denial never blocks onboarding). A fresh run
        // with the toggle off never prompts; replay mirrors the toggle both ways.
        if (wantsReminder && !digestEnabled) await setDigestEnabled(true);
        if (!wantsReminder && digestEnabled) await setDigestEnabled(false);
      }
      // Refresh shared profile state so Today shows the new name/avatar/funds.
      void refreshAccountProfile();
      void refreshBudget();
      markCompleted();
      trackOnboardingCompleted(isReplay);
      routeToTarget(target);
    } catch (error) {
      setErrorMessage(getOnboardingErrorMessage(error));
      setSubmitting(false);
    }
  };

  const handleFinish = () => {
    void finishOnboarding("today", false);
  };

  const handleSkipOptional = () => {
    void finishOnboarding("today", true);
  };

  const handleAddJob = () => {
    void finishOnboarding("work", false);
  };

  const handleAddLease = () => {
    void finishOnboarding("lease", false);
  };
  const renderYouStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">You</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        A quick hello, then the basics about your place and province.
      </Text>

      {/* v1.11.0: Language picker right at the start so the rest of the wizard,
          Today, Plan, Budget, Settings and Feedback immediately follow it. */}
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <Text className="font-inter-semibold text-sm text-text-primary">
          {t("onboarding.languageLabel")}
        </Text>
        <View className="mt-2 flex-row flex-wrap gap-2.5">
          {LANGUAGES.map((option) => {
            const selected = option.code === language;
            return (
              <Pressable
                key={option.code}
                onPress={() => setLanguage(option.code)}
                accessibilityRole="button"
                accessibilityLabel={`${option.nativeLabel} (${option.label})`}
                accessibilityState={{ selected }}
                className={cn(
                  "rounded-full border px-3.5 py-2 active:opacity-80",
                  selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                )}
              >
                <Text
                  className={cn(
                    "font-inter-semibold text-sm",
                    selected ? "text-primary" : "text-text-secondary",
                  )}
                >
                  {option.nativeLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          {t("language.pausedNote")}
        </Text>
      </View>

      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickTextField
          label="What should Keepwell OS call you? (optional)"
          value={youHome.preferredName}
          onChangeText={(value) => setYouHome((current) => ({ ...current, preferredName: value }))}
          placeholder="e.g. Alex"
          autoCapitalize="words"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Used in your greeting on Today. Leave blank to use your account name — it never changes
          the full name on emails and PDF exports.
        </Text>
        <View className="mt-4">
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
        </View>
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
    </View>
  );
  const renderHomeStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Home, pets &amp; transport</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        These tailor your starter tasks and unlock Pet Care and Vehicles.
      </Text>

      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickChoiceRow
          label="Laundry setup"
          options={LAUNDRY_CHOICES}
          value={youHome.laundrySetup}
          onChange={(value) => setYouHome((current) => ({ ...current, laundrySetup: value }))}
        />
      </View>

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
                  <Ionicons name="paw-outline" size={18} color={keepwellTokens.colors.textSecondary} />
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
                      color={keepwellTokens.colors.textSecondary}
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
              placeholderTextColor={keepwellTokens.colors.textSecondary}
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
              <Ionicons name="add" size={16} color={keepwellTokens.colors.primary} />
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
  const renderMoneyStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Money basics</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Optional — you can change any of this later in Budget.
      </Text>
      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        <QuickTextField
          label="Monthly take-home income (CAD)"
          value={money.monthlyIncome}
          onChangeText={(value) => updateMoney("monthlyIncome", value)}
          placeholder="e.g. 3200 (optional)"
          keyboardType="decimal-pad"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Powers Budget Income, Projected Leftover and what&apos;s left this month.
        </Text>
        <QuickTextField
          label="Current Funds starting balance (CAD)"
          value={money.currentFunds}
          onChangeText={(value) => updateMoney("currentFunds", value)}
          placeholder="e.g. 1200 (optional)"
          keyboardType="decimal-pad"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          The money you have on hand right now — used by Budget → Fund and Today. Leave blank for
          0.
        </Text>
      </View>

      <Text className="mt-5 font-inter-medium text-sm text-text-secondary">
        Your biggest recurring bill (optional)
      </Text>
      <View className="mt-2 rounded-2xl border border-border bg-surface p-4">
        <QuickTextField
          label="Bill name"
          value={money.billName}
          onChangeText={(value) => updateMoney("billName", value)}
          placeholder="e.g. Rent"
        />
        <QuickTextField
          label="Amount (CAD)"
          value={money.billAmount}
          onChangeText={(value) => updateMoney("billAmount", value)}
          placeholder="e.g. 1200"
          keyboardType="decimal-pad"
        />
        <QuickTextField
          label="Due day (1–31)"
          value={money.billDueDay}
          onChangeText={(value) => updateMoney("billDueDay", value)}
          placeholder="e.g. 1"
          keyboardType="number-pad"
        />
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Adds one monthly bill to Budget and Today&apos;s Up next. Leave all three blank to skip.
        </Text>
      </View>
    </View>
  );
  const renderRhythmStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Rhythm &amp; reminders</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Optional — you can change these anytime in Settings.
      </Text>

      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        {digestSupported ? (
          <>
            <QuickToggleRow
              label="Morning reminder"
              description="We'll ask for notification permission when you finish. Turn it off anytime."
              value={rhythm.reminderEnabled}
              onChange={(value) => updateRhythm("reminderEnabled", value)}
            />
            <TimeField
              label="Reminder time"
              value={rhythm.reminderTime}
              onChange={(value) => updateRhythm("reminderTime", value)}
              hourOnly
              helperText="Hour only — sets the daily digest reminder on this device."
            />
          </>
        ) : (
          <View className="flex-row items-start rounded-xl bg-primary-soft px-3 py-2.5">
            <Ionicons name="notifications-outline" size={14} color={keepwellTokens.colors.primary} />
            <Text className="ml-2 flex-1 font-inter-medium text-xs text-primary">
              Morning reminders are available in the Keepwell OS mobile app.
            </Text>
          </View>
        )}
      </View>

      <View className="mt-4 rounded-2xl border border-border bg-surface p-4">
        <QuickToggleRow
          label="Quiet hours"
          description="Keeps the daily digest calm overnight (no notifications)."
          value={rhythm.quietHoursEnabled}
          onChange={(value) => updateRhythm("quietHoursEnabled", value)}
        />
        {rhythm.quietHoursEnabled ? (
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TimeField
                label="Starts"
                value={rhythm.quietHoursStart}
                onChange={(value) => updateRhythm("quietHoursStart", value)}
              />
            </View>
            <View className="flex-1">
              <TimeField
                label="Ends"
                value={rhythm.quietHoursEnd}
                onChange={(value) => updateRhythm("quietHoursEnd", value)}
              />
            </View>
          </View>
        ) : null}
      </View>

      <Pressable
        onPress={handleSkipOptional}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Skip optional rhythm settings"
        className="mt-4 items-center py-2 active:opacity-70"
      >
        <Text className="font-inter-medium text-sm text-text-secondary">
          Skip for now — use defaults
        </Text>
      </Pressable>
    </View>
  );
  const finishSummaryLines: string[] = (() => {
    const homeLabel =
      HOME_TYPE_OPTIONS.find((option) => option.value === youHome.homeType)?.label ?? "Home";
    const laundryLabel =
      LAUNDRY_CHOICES.find((option) => option.value === youHome.laundrySetup)?.label ?? "Laundry";
    const lines: string[] = [];
    lines.push(
      youHome.preferredName.trim().length > 0
        ? `Greeting: ${youHome.preferredName.trim()}`
        : "Greeting: from your account name",
    );
    lines.push(`Home: ${homeLabel} · ${laundryLabel}`);
    if (hasPets) {
      lines.push(
        pets.length > 0 ? `Pets: ${pets.map((pet) => pet.name).join(", ")}` : "Pets: pet care on",
      );
    }
    if (transport.hasTransport) lines.push("Transport: Vehicles unlocked in More");
    lines.push(
      money.monthlyIncome.trim().length > 0
        ? `Monthly income: $${money.monthlyIncome.trim()}`
        : "Monthly income: add it later in Budget",
    );
    lines.push(
      money.billName.trim().length > 0
        ? `Recurring bill: ${money.billName.trim()}`
        : "Recurring bill: none yet",
    );
    lines.push(
      digestSupported && rhythm.reminderEnabled
        ? `Morning reminder: ${rhythm.reminderTime}`
        : "Morning reminder: off",
    );
    lines.push(
      rhythm.quietHoursEnabled
        ? `Quiet hours: ${rhythm.quietHoursStart}–${rhythm.quietHoursEnd}`
        : "Quiet hours: off",
    );
    return lines;
  })();

  const renderFinishStep = () => (
    <View>
      <Text className="font-inter-semibold text-xl text-text-primary">Almost done</Text>
      <Text className="mt-1 font-inter-regular text-sm text-text-secondary">
        Here&apos;s what will be ready when you enter Today.
      </Text>

      <View className="mt-5 rounded-2xl border border-border bg-surface p-4">
        {finishSummaryLines.map((line, index) => (
          <View
            key={`${index}-${line}`}
            className={index > 0 ? "mt-2 flex-row items-start" : "flex-row items-start"}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={15}
              color={keepwellTokens.colors.primary}
            />
            <Text className="ml-2 flex-1 font-inter-regular text-xs text-text-primary">{line}</Text>
          </View>
        ))}
      </View>

      {isReplay ? (
        <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
          Replay mode only updates Home Setup and never adds a bill.
        </Text>
      ) : null}

      <Text className="mt-5 font-inter-semibold text-base text-text-primary">
        Add a bit more (optional)
      </Text>
      <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
        These open right after your setup is saved. You can also add them later in More.
      </Text>

      <View className="mt-3 gap-3">
        <Pressable
          onPress={handleAddJob}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="Add a job"
          className="flex-row items-center rounded-2xl border border-border bg-surface px-4 py-3 active:bg-surface-secondary"
        >
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
            <Ionicons name="briefcase-outline" size={17} color={keepwellTokens.colors.primary} />
          </View>
          <View className="flex-1 pr-2">
            <Text className="font-inter-semibold text-sm text-text-primary">Add a job</Text>
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
              Pay rate, payday and tax — powers Work and Today&apos;s Next Payday.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={keepwellTokens.colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={handleAddLease}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="Add your lease"
          className="flex-row items-center rounded-2xl border border-border bg-surface px-4 py-3 active:bg-surface-secondary"
        >
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-primary-soft">
            <Ionicons name="key-outline" size={17} color={keepwellTokens.colors.primary} />
          </View>
          <View className="flex-1 pr-2">
            <Text className="font-inter-semibold text-sm text-text-primary">Add your lease</Text>
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
              Lease end date and landlord — powers Lease &amp; Condition Log and Today&apos;s
              countdown.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={keepwellTokens.colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title={t("onboarding.title")}
        backLabel={isReplay ? t("common.cancel") : undefined}
        onBack={isReplay ? () => goBackOr("/settings") : undefined}
        right={
          <Text className="font-inter-medium text-sm text-text-secondary">
            {step} / {TOTAL_STEPS}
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
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode={KEYBOARD_DISMISS_MODE}
          showsVerticalScrollIndicator={false}
        >
          {isReplay ? (
            <View className="mb-4 flex-row items-start rounded-xl border border-primary bg-primary-soft px-3 py-2.5">
              <Ionicons name="refresh-outline" size={16} color={keepwellTokens.colors.primary} />
              <Text className="ml-2 flex-1 font-inter-medium text-xs text-primary">
                Replay mode — finishing re-saves your Home Setup.
              </Text>
            </View>
          ) : null}
          {isGuestPreview ? (
            <View className="mb-4 flex-row items-start rounded-xl border border-warning bg-warning-soft px-3 py-2.5">
              <Ionicons name="construct-outline" size={16} color={keepwellTokens.colors.warning} />
              <Text className="ml-2 flex-1 font-inter-medium text-xs text-warning">
                {__DEV__ && !pendingConfirmationEmail
                  ? "Dev preview — selections won't be saved to Supabase. Sign in to persist your home setup."
                  : "Preview mode — confirm your email to save your Home Setup. You can finish the wizard now; nothing is saved until you confirm and sign in."}
              </Text>
            </View>
          ) : null}
          {step === 1 ? renderYouStep() : null}
          {step === 2 ? renderHomeStep() : null}
          {step === 3 ? renderMoneyStep() : null}
          {step === 4 ? renderRhythmStep() : null}
          {step === 5 ? renderFinishStep() : null}
        </ScrollView>

        <View
          className="border-t border-border bg-surface px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          {errorMessage ? (
            <View className="mb-3 flex-row items-start rounded-xl border border-error bg-error-soft px-3 py-2.5">
              <Ionicons name="alert-circle-outline" size={18} color={keepwellTokens.colors.error} />
              <Text className="ml-2 flex-1 font-inter-medium text-sm text-error">{errorMessage}</Text>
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
                <ActivityIndicator color={keepwellTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-base text-white">
                  {step < TOTAL_STEPS ? "Next" : "Enter Today"}
                </Text>
              )}
            </Pressable>
          </View>

          <LegalFooterLinks className="mt-2" />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}









