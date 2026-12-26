import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";

import { ConfirmEmailBanner } from "@/components/auth/ConfirmEmailBanner";
import { AccessTagBadges } from "@/components/profile/AccessTagBadges";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { QuickTextField, QuickToggleRow } from "@/components/quick-create/FormControls";
import { DropdownField } from "@/components/settings/DropdownField";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { AccordionCard, InlineError, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/LanguageContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import {
  TRANSPORT_TYPE_OPTIONS,
  normalizeTransportTypes,
  toggleTransportType,
  type TransportType,
} from "@/lib/onboardingRules";
import {
  getProfileErrorMessage,
  removeAvatarFile,
  uploadAvatar,
  type AvatarFileInput,
  type ProfileUpdateInput,
} from "@/lib/profile";
import { inferImageMimeType } from "@/lib/privateImage";
import { getCountryOptions, normalizeCountryCode } from "@/lib/regionalTypes";
import { invalidateSignedUrl } from "@/lib/signedUrlCache";
import {
  AVATAR_MAX_BYTES,
  buildProfileDraft,
  buildTransportSettingsPayload,
  isExternalAvatarUrl,
  validateAvatarFile,
  validateProfileDraft,
  type ProfileDraftInput,
} from "@/lib/profileRules";
import {
  formatTaxRatePercent,
  getDefaultRegionCode,
  getPostalCodeLabel,
  getPostalCodePlaceholder,
  getRegionFieldLabel,
  getRegionOptions,
  getRegionRateOverrides,
  getTaxModeDefault,
  getTaxRateComponentsLabel,
  hasRegionPresets,
  normalizeTaxMode,
  parseCustomTaxRateInput,
  resolveRegionPreset,
} from "@/lib/taxPresets";
import { keepwellTokens } from "@/theme/tokens";
import type { TaxMode } from "@/types/contracts";

/**
 * Profile sub-page (#13): avatar upload, contact fields, emergency default
 * contact (synced with Safety & ICE Card), pet-care toggle, and Save Changes.
 * Lives on the root Stack (hidden tab bar) with a "< Settings" back link.
 */
export default function ProfileScreen() {
  const { user } = useAuth();
  const { profile: homeProfile, updateHasPets } = useOnboarding();
  const { t } = useI18n();
  const {
    profile,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    saveProfile,
  } = useSafety();

  const fallbackEmail = user?.email ?? null;
  const [draft, setDraft] = useState<ProfileDraftInput>(() =>
    buildProfileDraft(null, fallbackEmail),
  );
  const [avatarFile, setAvatarFile] = useState<AvatarFileInput | null>(null);
  const [avatarRemoved, setAvatarRemoved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [savingPets, setSavingPets] = useState(false);
  const [petError, setPetError] = useState<string | null>(null);
  const [savingTransport, setSavingTransport] = useState(false);
  const [transportError, setTransportError] = useState<string | null>(null);
  const [avatarRefreshKey, setAvatarRefreshKey] = useState(0);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [avatarErrorReason, setAvatarErrorReason] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const signedIn = user !== null;
  const hasPets = homeProfile?.has_pets ?? false;
  const hasTransport = profile?.has_transport ?? false;
  const transportTypes = normalizeTransportTypes(profile?.transport_types);
  const showSpinner = loading && profile === null && !error;
  const avatarPath = avatarRemoved ? null : (profile?.avatar_url ?? null);
  const hasAvatarToRemove = Boolean(avatarFile) || Boolean(profile?.avatar_url && !avatarRemoved);

  const countryCode = normalizeCountryCode(draft.countryCode);
  const countryOptions = getCountryOptions(countryCode);
  const regionPreset = resolveRegionPreset(countryCode, draft.regionCode);
  const regionOptions = getRegionOptions(countryCode).map((option) => ({
    value: option.value,
    label: option.name,
  }));
  const canPickRegion = hasRegionPresets(countryCode);
  // v1.11.2: every launch country has a real geographic region dropdown; the
  // field label + postal label adapt per country (State, Nation, County, …).
  const regionFieldLabel = getRegionFieldLabel(countryCode);
  const postalLabel = getPostalCodeLabel(countryCode);
  const postalPlaceholder = getPostalCodePlaceholder(countryCode);
  const rateOverrides = getRegionRateOverrides(countryCode);
  const hasCustomRate = draft.customTaxRate.trim().length > 0;
  const countryDefaultMode = getTaxModeDefault(countryCode);
  const countryDefaultModeLabel =
    countryDefaultMode === "inclusive" ? t("tax.modeInclusive") : t("tax.modeExclusive");
  const countryLabel = getCountryOptions(countryCode).find((option) => option.value === countryCode)?.label ?? countryCode;
  const parsedCustomRate = parseCustomTaxRateInput(draft.customTaxRate);
  const activeTaxMode: TaxMode = normalizeTaxMode(draft.taxMode) ?? countryDefaultMode;
  const taxSummaryText =
    parsedCustomRate.ok && parsedCustomRate.rate !== null
      ? `Custom override — ${formatTaxRatePercent(parsedCustomRate.rate)}`
      : regionPreset
        ? `${regionPreset.label} (${regionPreset.code}) — ${getTaxRateComponentsLabel(regionPreset)} = ${formatTaxRatePercent(regionPreset.combinedRate)}`
        : t("tax.chooseRegionOrCustom");
  const taxModeOptions: { value: TaxMode; label: string }[] = [
    { value: "exclusive", label: t("tax.modeExclusive") },
    { value: "inclusive", label: t("tax.modeInclusive") },
  ];

  // Refresh the 1-hour avatar signed URL whenever the Profile screen gains focus.
  useFocusEffect(
    useCallback(() => {
      setAvatarRefreshKey((key) => key + 1);
    }, []),
  );

  useEffect(() => {
    if (!profile) return;
    setDraft(buildProfileDraft(profile, fallbackEmail));
  }, [
    profile?.updated_at,
    profile?.full_name,
    profile?.email,
    profile?.phone,
    profile?.address,
    profile?.address_unit,
    profile?.emergency_contact_name,
    profile?.emergency_contact_phone,
    profile?.country_code,
    profile?.region_code,
    profile?.custom_tax_rate,
    profile?.tax_inclusive,
    profile?.city_label,
    profile?.postal_code,
    fallbackEmail,
  ]);

  const updateField = <K extends keyof ProfileDraftInput>(key: K, value: ProfileDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setSavedNotice(false);
  };

  const handleTogglePets = async (next: boolean) => {
    if (savingPets || !user) return;
    setPetError(null);
    setSavingPets(true);
    try {
      await updateHasPets(next);
    } catch (toggleError) {
      setPetError(
        toggleError instanceof Error ? toggleError.message : "Could not update your pet care setting.",
      );
    } finally {
      setSavingPets(false);
    }
  };

  const persistTransport = async (nextHasTransport: boolean, nextTypes: TransportType[]) => {
    if (savingTransport || !user) return;
    setTransportError(null);
    setSavingTransport(true);
    try {
      await saveProfile(buildTransportSettingsPayload(nextHasTransport, nextTypes));
    } catch (toggleError) {
      setTransportError(
        toggleError instanceof Error
          ? toggleError.message
          : "Could not update your transport setting.",
      );
    } finally {
      setSavingTransport(false);
    }
  };

  const handleToggleTransport = (next: boolean) => {
    void persistTransport(next, transportTypes);
  };

  const handleToggleTransportType = (type: TransportType) => {
    void persistTransport(true, toggleTransportType(transportTypes, type));
  };

  const handlePickPhoto = async () => {
    if (saving || !signedIn) return;
    setFormError(null);
    try {
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setFormError("Allow photo access in your device settings to choose a profile photo.");
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const mimeType =
        inferImageMimeType({ mimeType: asset.mimeType, fileName: asset.fileName ?? asset.uri }) ??
        "image/jpeg";
      const check = validateAvatarFile({ mimeType, size: asset.fileSize ?? null });
      if (!check.ok) {
        setFormError(check.error);
        return;
      }
      setAvatarFile({ uri: asset.uri, mimeType, size: asset.fileSize ?? null });
      setAvatarRemoved(false);
      setSavedNotice(false);
    } catch {
      setFormError("Could not open your photo library. Please try again.");
    }
  };

  const handleRemovePhoto = () => {
    if (saving) return;
    setAvatarFile(null);
    if (profile?.avatar_url) setAvatarRemoved(true);
    setFormError(null);
    setSavedNotice(false);
    setAvatarRefreshKey((key) => key + 1);
  };

  const handleRefresh = async () => {
    setAvatarRefreshKey((key) => key + 1);
    await refresh();
  };

  // Retry after an avatar load error: drop the cached link and re-resolve.
  const handleRetryAvatar = () => {
    setAvatarLoadError(false);
    setAvatarErrorReason(null);
    if (profile?.avatar_url) invalidateSignedUrl(profile.avatar_url);
    setAvatarRefreshKey((key) => key + 1);
  };

  const handleSave = async () => {
    if (saving) return;
    setFormError(null);
    setSavedNotice(false);
    const validated = validateProfileDraft(draft);
    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }
    if (!user) {
      setFormError("Sign in to save your profile.");
      return;
    }

    setSaving(true);
    let uploadedPath: string | null = null;
    try {
      const previousAvatar = profile?.avatar_url ?? null;
      let nextAvatarPath: string | null | undefined;
      if (avatarFile) {
        uploadedPath = await uploadAvatar(user.id, avatarFile);
        invalidateSignedUrl(uploadedPath);
        nextAvatarPath = uploadedPath;
      } else if (avatarRemoved) {
        nextAvatarPath = null;
      }

      const patch: ProfileUpdateInput = { ...validated.payload };
      if (nextAvatarPath !== undefined) patch.avatar_url = nextAvatarPath;
      const updated = await saveProfile(patch);

      if (
        previousAvatar &&
        previousAvatar !== updated.avatar_url &&
        !isExternalAvatarUrl(previousAvatar)
      ) {
        invalidateSignedUrl(previousAvatar);
        try {
          await removeAvatarFile(previousAvatar);
        } catch {
          // Best-effort cleanup; the profile row already points at the new state.
        }
      }

      if (nextAvatarPath !== undefined) {
        setAvatarFile(null);
        setAvatarRemoved(false);
        setAvatarLoadError(false);
        setAvatarErrorReason(null);
        setAvatarRefreshKey((key) => key + 1);
      }
      setDraft(buildProfileDraft(updated, fallbackEmail));
      setSavedNotice(true);
    } catch (saveError) {
      if (uploadedPath) {
        invalidateSignedUrl(uploadedPath);
        try {
          await removeAvatarFile(uploadedPath);
        } catch {
          // Best-effort cleanup of the orphaned upload.
        }
      }
      setFormError(getProfileErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title={t("profile.title")}
        backLabel={t("settings.title")}
        onBack={() => goBackOr("/settings")}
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
            onRefresh={() => void handleRefresh()}
            tintColor={keepwellTokens.colors.primary}
            colors={[keepwellTokens.colors.primary]}
          />
        }
      >
        <ConfirmEmailBanner />
        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => void handleRefresh()}
            className="mb-3"
          />
        ) : null}
        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mb-3" />
        ) : null}
        {!signedIn ? (
          <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
            You are viewing a guest preview. Sign in to save your profile and photo.
          </Text>
        ) : null}
        {savedNotice ? (
          <Text className="mb-3 font-inter-semibold text-sm text-success">
            Profile saved — Safety & ICE Card updated.
          </Text>
        ) : null}
        {formError ? (
          <InlineError message={formError} onDismiss={() => setFormError(null)} className="mb-3" />
        ) : null}

        {showSpinner ? (
          <View className="items-center py-10">
            <ActivityIndicator color={keepwellTokens.colors.primary} />
          </View>
        ) : (
          <>
            <AccordionCard
              title={t("profile.sectionContact")}
              icon="person-circle-outline"
              defaultExpanded
            >
              <View className="items-center pt-3">
                <ProfileAvatar
                  avatarPath={avatarPath}
                  previewUri={avatarFile?.uri ?? null}
                  name={draft.fullName || profile?.full_name}
                  email={draft.email || fallbackEmail}
                  size={92}
                  refreshKey={avatarRefreshKey}
                  showErrorReason={false}
                  onLoadError={(message) => {
                    setAvatarLoadError(true);
                    setAvatarErrorReason(message?.trim() || null);
                  }}
                  onRetry={() => {
                    setAvatarLoadError(false);
                    setAvatarErrorReason(null);
                  }}
                />
                {avatarLoadError && avatarPath && !avatarFile ? (
                  <View className="mt-2 items-center">
                    <View className="flex-row items-center">
                      <Text className="font-inter-regular text-xs text-text-secondary">
                        Couldn&apos;t load your photo - showing initials.
                      </Text>
                      <Pressable
                        onPress={handleRetryAvatar}
                        accessibilityRole="button"
                        accessibilityLabel="Retry loading profile photo"
                        hitSlop={8}
                        className="ml-2 rounded-full border border-primary bg-surface px-2.5 py-1 active:opacity-80"
                      >
                        <Text className="font-inter-semibold text-[11px] text-primary">Retry</Text>
                      </Pressable>
                    </View>
                    {avatarErrorReason ? (
                      <Text className="mt-0.5 text-center font-inter-regular text-[10px] text-text-secondary">
                        {avatarErrorReason}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                <AccessTagBadges
                  accessTags={profile?.access_tags}
                  isAdmin={profile?.is_admin}
                  className="mt-2 justify-center"
                />
                <View className="mt-3 flex-row gap-2">
                  <Pressable
                    onPress={() => void handlePickPhoto()}
                    disabled={saving || !signedIn}
                    accessibilityRole="button"
                    accessibilityLabel="Choose photo"
                    className={cn(
                      "rounded-xl border border-primary bg-surface px-4 py-2 active:opacity-80",
                      (saving || !signedIn) && "opacity-60",
                    )}
                  >
                    <Text className="font-inter-semibold text-sm text-primary">Choose photo</Text>
                  </Pressable>
                  {hasAvatarToRemove ? (
                    <Pressable
                      onPress={handleRemovePhoto}
                      disabled={saving}
                      accessibilityRole="button"
                      accessibilityLabel="Remove photo"
                      className="rounded-xl border border-border bg-surface px-4 py-2 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-sm text-text-secondary">
                        Remove photo
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                  JPG, PNG, or WebP up to {Math.round(AVATAR_MAX_BYTES / (1024 * 1024))} MB.
                </Text>
              </View>

              <View className="mt-4 border-t border-border pt-1">
                <QuickTextField
                  label={t("profile.fullName")}
                  value={draft.fullName}
                  onChangeText={(value) => updateField("fullName", value)}
                  placeholder="Your name"
                  editable={signedIn && !saving}
                />
                <QuickTextField
                  label={t("profile.preferredName")}
                  value={draft.preferredName}
                  onChangeText={(value) => updateField("preferredName", value)}
                  placeholder="e.g. Alex"
                  editable={signedIn && !saving}
                />
                <Text className="mb-2 font-inter-regular text-[11px] text-text-secondary">
                  Shown in greetings on Today. Leave blank to greet you by your full name. Your full
                  name stays on emails and PDF exports.
                </Text>
                <QuickTextField
                  label={t("profile.email")}
                  value={draft.email}
                  onChangeText={(value) => updateField("email", value)}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  editable={signedIn && !saving}
                />
                <QuickTextField
                  label="Phone"
                  value={draft.phone}
                  onChangeText={(value) => updateField("phone", value)}
                  placeholder="(555) 123-4567"
                  keyboardType="phone-pad"
                  editable={signedIn && !saving}
                />
              </View>
            </AccordionCard>

            <AccordionCard title={t("profile.sectionAddress")} icon="location-outline">
              <QuickTextField
                label="Property name (optional)"
                value={draft.propertyName}
                onChangeText={(value) => updateField("propertyName", value)}
                placeholder="e.g. Maple Court Apartments"
                helperText="Used to prefill new leases (Lease & Condition Log)."
                editable={signedIn && !saving}
              />
              <QuickTextField
                label={t("profile.street")}
                required
                value={draft.address}
                onChangeText={(value) => updateField("address", value)}
                placeholder="123 Main St"
                editable={signedIn && !saving}
              />
              <QuickTextField
                label={t("profile.unit")}
                value={draft.unit}
                onChangeText={(value) => updateField("unit", value)}
                placeholder="e.g. Apt 502"
                editable={signedIn && !saving}
              />
              <QuickTextField
                label={t("profile.city")}
                value={draft.cityLabel}
                onChangeText={(value) => updateField("cityLabel", value)}
                placeholder="e.g. Vancouver"
                editable={signedIn && !saving}
              />
              <DropdownField
                label={t("profile.country")}
                value={countryCode}
                options={countryOptions}
                onChange={(value) => {
                  // v1.11.2: a country change resets the region to that
                  // country's geographic default, auto-applies its tax mode
                  // default and clears a custom rate from the old country.
                  updateField("countryCode", value);
                  updateField("regionCode", getDefaultRegionCode(value));
                  updateField("taxMode", getTaxModeDefault(value));
                  updateField("customTaxRate", "");
                }}
                placeholder={t("profile.selectCountry")}
                disabled={!signedIn || saving}
              />
              {canPickRegion ? (
                <DropdownField
                  label={regionFieldLabel}
                  value={draft.regionCode}
                  options={regionOptions}
                  onChange={(value) => {
                    // Each geographic region carries its own tax/VAT rate — a
                    // different region invalidates a custom rate override.
                    updateField("regionCode", value);
                    updateField("customTaxRate", "");
                  }}
                  placeholder={`Select ${regionFieldLabel.toLowerCase()}`}
                  disabled={!signedIn || saving}
                />
              ) : (
                <QuickTextField
                  label={t("profile.regionFree")}
                  value={draft.regionCode}
                  onChangeText={(value) => updateField("regionCode", value)}
                  placeholder="e.g. California"
                  editable={signedIn && !saving}
                />
              )}
              <QuickTextField
                label={postalLabel}
                value={draft.postalCode}
                onChangeText={(value) => updateField("postalCode", value)}
                placeholder={postalPlaceholder}
                autoCapitalize="none"
                editable={signedIn && !saving}
              />

            </AccordionCard>
            <AccordionCard title={t("profile.sectionTax")} icon="receipt-outline">
              <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
                {t("tax.presetDesc")}
              </Text>
              <View className="mt-3 rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
                <Text className="font-inter-medium text-xs text-text-secondary">
                  {t("tax.presetTitle")}
                </Text>
                <Text className="mt-1 font-inter-semibold text-sm text-text-primary">
                  {taxSummaryText}
                  {" \u00b7 "}
                  {activeTaxMode === "inclusive" ? t("tax.pricesInclude") : t("tax.pricesExclude")}
                </Text>
              </View>

              <OptionChipGroup
                label={t("tax.modeTitle")}
                options={taxModeOptions}
                value={activeTaxMode}
                onChange={(value) => updateField("taxMode", value)}
                disabled={!signedIn || saving}
              />
              <Text className="mt-1.5 font-inter-regular text-xs text-text-secondary">
                {activeTaxMode === "inclusive"
                  ? t("tax.modeInclusiveDesc")
                  : t("tax.modeExclusiveDesc")}
              </Text>
              <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
                {t("tax.defaultHint", {
                  country: countryLabel,
                  mode: countryDefaultModeLabel,
                })}{" "}
                {t("tax.countryChangeHint")}
              </Text>

              {countryCode === "US" ? (
                <Text className="mt-2 font-inter-regular text-[11px] text-text-secondary">
                  {t("tax.usLocalNote")}
                </Text>
              ) : null}

              {/* v1.11.2: reduced / zero VAT now lives here (Tax section) as a
                  quick rate override — never as an address state/region row. */}
              {rateOverrides.length > 0 || hasCustomRate ? (
                <View className="mt-3">
                  <Text className="font-inter-medium text-xs text-text-secondary">
                    {t("tax.overrideTitle")}
                  </Text>
                  <View className="mt-1.5 flex-row flex-wrap gap-2">
                    {rateOverrides.map((override) => {
                      const selected = draft.customTaxRate.trim() === String(override.percent);
                      return (
                        <Pressable
                          key={override.label}
                          onPress={() => updateField("customTaxRate", String(override.percent))}
                          disabled={!signedIn || saving}
                          accessibilityRole="button"
                          accessibilityLabel={`${override.label} rate override`}
                          accessibilityState={{ selected }}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 active:opacity-80",
                            selected
                              ? "border-primary bg-primary-soft"
                              : "border-border bg-surface",
                            (!signedIn || saving) && "opacity-60",
                          )}
                        >
                          <Text
                            className={cn(
                              "font-inter-semibold text-sm",
                              selected ? "text-primary" : "text-text-secondary",
                            )}
                          >
                            {override.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {hasCustomRate ? (
                      <Pressable
                        onPress={() => updateField("customTaxRate", "")}
                        disabled={!signedIn || saving}
                        accessibilityRole="button"
                        accessibilityLabel={t("tax.clearOverride")}
                        className="rounded-full border border-border-strong bg-surface px-3.5 py-1.5 active:opacity-80"
                      >
                        <Text className="font-inter-semibold text-sm text-text-secondary">
                          {t("tax.clearOverride")}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ) : null}

              <Pressable
                onPress={() => setShowAdvanced((current) => !current)}
                accessibilityRole="button"
                accessibilityLabel={
                  showAdvanced ? "Collapse advanced tax options" : "Expand advanced tax options"
                }
                accessibilityState={{ expanded: showAdvanced }}
                className="mt-3 flex-row items-center justify-between py-2 active:opacity-70"
              >
                <Text className="font-inter-semibold text-sm text-text-secondary">
                  {t("tax.advanced")}
                </Text>
                <Ionicons
                  name={showAdvanced ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={keepwellTokens.colors.textSecondary}
                />
              </Pressable>

              {showAdvanced ? (
                <View className="border-t border-border pt-1">
                  <QuickTextField
                    label={t("tax.customRateLabel")}
                    value={draft.customTaxRate}
                    onChangeText={(value) => updateField("customTaxRate", value)}
                    placeholder={t("tax.customRatePlaceholder")}
                    keyboardType="decimal-pad"
                    autoCapitalize="none"
                    editable={signedIn && !saving}
                  />
                </View>
              ) : null}
            </AccordionCard>

            <AccordionCard title={t("profile.sectionEmergency")} icon="medkit-outline">
              <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
                Used when your Safety &amp; ICE Card has no saved emergency contacts.
              </Text>
              <QuickTextField
                label="Contact name"
                value={draft.emergencyContactName}
                onChangeText={(value) => updateField("emergencyContactName", value)}
                placeholder="Name"
                editable={signedIn && !saving}
              />
              <QuickTextField
                label="Contact phone"
                value={draft.emergencyContactPhone}
                onChangeText={(value) => updateField("emergencyContactPhone", value)}
                placeholder="(555) 123-4567"
                keyboardType="phone-pad"
                editable={signedIn && !saving}
              />
            </AccordionCard>

            <AccordionCard
              title={t("profile.sectionPets")}
              icon="paw-outline"
              right={
                savingPets ? (
                  <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
                ) : undefined
              }
            >
              <QuickToggleRow
                label="I have pets"
                description="Adds pet care notes to your Safety & ICE Card."
                value={hasPets}
                onChange={(next) => void handleTogglePets(next)}
                disabled={savingPets || !user}
              />
              {!user ? (
                <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                  Sign in to change your pet care setting.
                </Text>
              ) : null}
              {petError ? (
                <InlineError message={petError} className="mt-3" onDismiss={() => setPetError(null)} />
              ) : null}
            </AccordionCard>
            <AccordionCard
              title={t("profile.sectionVehicles")}
              icon="car-outline"
              right={
                savingTransport ? (
                  <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
                ) : undefined
              }
            >
              <QuickToggleRow
                label="I own a vehicle or transport"
                description="Unlocks the Vehicles row in More."
                value={hasTransport}
                onChange={handleToggleTransport}
                disabled={savingTransport || !user}
              />
              {hasTransport ? (
                <View className="mt-2">
                  <Text className="font-inter-medium text-sm text-text-secondary">
                    Transport types
                  </Text>
                  <View className="mt-2 flex-row flex-wrap gap-2">
                    {TRANSPORT_TYPE_OPTIONS.map((option) => {
                      const selected = transportTypes.includes(option.value);
                      const disabled = savingTransport || !user;
                      return (
                        <Pressable
                          key={option.value}
                          onPress={() => handleToggleTransportType(option.value)}
                          disabled={disabled}
                          accessibilityRole="button"
                          accessibilityState={{ selected, disabled }}
                          accessibilityLabel={`Transport type: ${option.label}`}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 active:opacity-80",
                            selected
                              ? "border-primary bg-primary-soft"
                              : "border-border bg-surface",
                            disabled && "opacity-60",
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
                </View>
              ) : null}
              {!user ? (
                <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                  Sign in to change your transport setting.
                </Text>
              ) : null}
              {transportError ? (
                <InlineError
                  message={transportError}
                  className="mt-3"
                  onDismiss={() => setTransportError(null)}
                />
              ) : null}
            </AccordionCard>

            <Pressable
              onPress={() => void handleSave()}
              disabled={saving || !signedIn}
              accessibilityRole="button"
              accessibilityLabel={t("common.saveChanges")}
              className={cn(
                "mt-5 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
                (saving || !signedIn) && "opacity-70",
              )}
            >
              {saving ? (
                <ActivityIndicator color={keepwellTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-base text-white">
                  {t("common.saveChanges")}
                </Text>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}