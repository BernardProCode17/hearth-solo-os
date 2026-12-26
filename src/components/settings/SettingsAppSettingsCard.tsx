import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickToggleRow } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { SettingsAboutCard } from "@/components/settings/SettingsAboutCard";
import { AccordionCard, InlineError } from "@/components/ui";
import { useAnalytics } from "@/context/AnalyticsContext";
import { useI18n, useLanguage } from "@/context/LanguageContext";
import { useTabBar } from "@/context/TabBarContext";
import { useTheme, useThemeColors } from "@/context/ThemeContext";
import { useVaultLock } from "@/context/VaultLockContext";
import { cn } from "@/lib/cn";
import { TAB_BAR_OPTIONS } from "@/lib/tabBarRules";
import { LANGUAGES, type LanguageOption } from "@/i18n";
import {
  PIN_MAX_LENGTH,
  getPinPolicyHint,
  getVaultLockErrorMessage,
  validatePinSetup,
} from "@/lib/vaultLockRules";
import { THEME_OPTIONS, type ThemeDefinition } from "@/theme/themes";

export type SettingsAppSettingsCardProps = {
  signedIn: boolean;
};

type PinMode = "none" | "setup" | "change" | "disable";

/** Chip options for the two customizable bottom-menu slots (v1.12.0). */
const BOTTOM_BAR_OPTIONS = TAB_BAR_OPTIONS.map((option) => ({
  value: option.key,
  label: option.label,
}));

/**
 * App settings (v1.10.0, Batch 4): the three light-mode themes (Linen default
 * plus Soft Linen, Muted Sage, and Paper — each toning colour/contrast down a
 * little) and the Vault & ID Card privacy lock (app PIN + optional biometric
 * unlock). The theme applies instantly and persists on the device + profile.
 * v1.12.0: also the Bottom menu bar picker — Today, the center + (Quick Create)
 * and More stay pinned; the two remaining tab slots are user-chosen sections
 * (Plan and Budget by default) stored on the device and applied live.
 */
export function SettingsAppSettingsCard({ signedIn }: SettingsAppSettingsCardProps) {
  const colors = useThemeColors();
  const { themeId, setTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { t } = useI18n();
  const { slots, setSlot, resetSlots, hydrated } = useTabBar();
  const lock = useVaultLock();
  const analytics = useAnalytics();

  const [pinMode, setPinMode] = useState<PinMode>("none");
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetPinForm = () => {
    setPinMode("none");
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setError(null);
  };

  const openPinMode = (mode: PinMode) => {
    setNotice(null);
    setError(null);
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setPinMode(mode);
  };

  const handleLockToggle = (next: boolean) => {
    if (busy) return;
    if (next) {
      openPinMode("setup");
      return;
    }
    openPinMode("disable");
  };

  const handlePinSave = async () => {
    if (busy) return;
    setError(null);
    setNotice(null);

    if (pinMode === "disable") {
      if (currentPin.trim().length === 0) {
        setError("Enter your current PIN to turn the lock off.");
        return;
      }
      setBusy(true);
      try {
        const result = await lock.disableLock(currentPin.trim());
        if (!result.ok) {
          setError(result.error ?? "That PIN didn't match.");
          return;
        }
        resetPinForm();
        setNotice("Vault & ID lock is off on this device.");
      } catch (disableError) {
        setError(getVaultLockErrorMessage(disableError));
      } finally {
        setBusy(false);
      }
      return;
    }

    const setup = validatePinSetup(newPin, confirmPin);
    if (!setup.ok) {
      setError(setup.error);
      return;
    }
    setBusy(true);
    try {
      if (pinMode === "change") {
        if (currentPin.trim().length === 0) {
          setError("Enter your current PIN first.");
          return;
        }
        const result = await lock.changePin(currentPin.trim(), setup.payload.pin);
        if (!result.ok) {
          setError(result.error ?? "That PIN didn't match.");
          return;
        }
        resetPinForm();
        setNotice("PIN updated.");
        return;
      }
      await lock.enableLock(setup.payload.pin, lock.biometricAvailable);
      resetPinForm();
      setNotice(
        lock.biometricAvailable
          ? `Vault & ID lock is on — unlock with ${lock.biometricLabel} or your PIN.`
          : "Vault & ID lock is on — unlock with your PIN.",
      );
    } catch (saveError) {
      setError(getVaultLockErrorMessage(saveError));
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricToggle = async (next: boolean) => {
    if (busy) return;
    setError(null);
    try {
      await lock.setBiometricEnabled(next);
      setNotice(next ? `${lock.biometricLabel} unlock is on.` : `${lock.biometricLabel} unlock is off.`);
    } catch (toggleError) {
      setError(getVaultLockErrorMessage(toggleError));
    }
  };

  const pinFieldClass =
    "mt-1.5 rounded-xl border border-border bg-surface-secondary px-3 py-2.5 font-inter-semibold text-base tracking-[4px] text-text-primary";

  return (
    <AccordionCard title={t("settings.appSettings")} icon="color-palette-outline" defaultExpanded>
      <Text className="mt-3 font-inter-semibold text-sm text-text-primary">
        {t("settings.languageTitle")}
      </Text>
      <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
        {t("settings.languageDesc")}
      </Text>
      <View className="mt-3 gap-2.5">
        {LANGUAGES.map((option) => (
          <LanguageOptionCard
            key={option.code}
            option={option}
            selected={option.code === language}
            onSelect={() => {
              setLanguage(option.code);
              setNotice(t("settings.languageUpdated"));
              setError(null);
            }}
          />
        ))}
      </View>
      <Text className="mt-2 font-inter-regular text-[11px] text-text-secondary">
        {t("language.pausedNote")}
      </Text>

      <View className="mt-5 border-t border-border pt-4">
        <Text className="font-inter-semibold text-sm text-text-primary">
          {t("settings.themeTitle")}
        </Text>
        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
          {t("settings.themeDesc")}
        </Text>
        <View className="mt-3 gap-2.5">
          {THEME_OPTIONS.map((option) => (
            <ThemeOptionCard
              key={option.id}
              option={option}
              selected={option.id === themeId}
              onSelect={() => {
                setTheme(option.id);
                setNotice(t("settings.themeApplied"));
                setError(null);
              }}
            />
          ))}
        </View>
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <Text className="font-inter-semibold text-sm text-text-primary">
          Bottom menu bar
        </Text>
        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
          Pick the two middle tabs. Today, the center + and More always stay pinned.
        </Text>
        <OptionChipGroup
          label="First tab"
          options={BOTTOM_BAR_OPTIONS}
          value={slots[0]}
          onChange={(value) => {
            setSlot(0, value);
            setNotice("Bottom menu bar updated.");
            setError(null);
          }}
          disabled={!hydrated}
        />
        <OptionChipGroup
          label="Second tab"
          options={BOTTOM_BAR_OPTIONS}
          value={slots[1]}
          onChange={(value) => {
            setSlot(1, value);
            setNotice("Bottom menu bar updated.");
            setError(null);
          }}
          disabled={!hydrated}
        />
        <Pressable
          onPress={() => {
            resetSlots();
            setNotice("Bottom menu bar reset to Plan and Budget.");
            setError(null);
          }}
          disabled={!hydrated}
          accessibilityRole="button"
          accessibilityLabel="Reset bottom menu bar to the default tabs"
          className={cn(
            "mt-3 flex-row items-center self-start rounded-full border border-border bg-surface px-3.5 py-1.5 active:opacity-80",
            !hydrated && "opacity-60",
          )}
        >
          <Ionicons name="refresh-outline" size={14} color={colors.textSecondary} />
          <Text className="ml-1.5 font-inter-semibold text-sm text-text-secondary">
            Reset to Plan &amp; Budget
          </Text>
        </Pressable>
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <Text className="font-inter-semibold text-sm text-text-primary">
          {t("settings.vaultLockTitle")}
        </Text>
        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
          {t("settings.vaultLockDesc")}
        </Text>

        {!signedIn ? (
          <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
            {t("settings.vaultLockSignIn")}
          </Text>
        ) : !lock.ready ? (
          <View className="items-start py-4">
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : (
          <>
            <QuickToggleRow
              label="Lock Vault & ID Cards"
              description={
                lock.enabled
                  ? lock.biometricEnabled && lock.biometricAvailable
                    ? `On — ${lock.biometricLabel} or PIN.`
                    : "On — unlock with your PIN."
                  : "Off — your documents and ID cards open straight away."
              }
              value={lock.enabled}
              onChange={handleLockToggle}
              disabled={busy}
            />

            {lock.enabled ? (
              <>
                {lock.biometricAvailable ? (
                  <View className="mt-3 border-t border-border pt-3">
                    <QuickToggleRow
                      label={`Unlock with ${lock.biometricLabel}`}
                      description="Use your fingerprint or face instead of typing the PIN."
                      value={lock.biometricEnabled}
                      onChange={(next) => void handleBiometricToggle(next)}
                      disabled={busy}
                    />
                  </View>
                ) : (
                  <Text className="mt-2 font-inter-regular text-[11px] text-text-secondary">
                    Biometrics aren&apos;t available here — your PIN is used to unlock.
                  </Text>
                )}
                <View className="mt-3 flex-row flex-wrap items-center gap-2">
                  <Pressable
                    onPress={() => openPinMode("change")}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Change PIN"
                    className="flex-row items-center rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80"
                  >
                    <Ionicons name="key-outline" size={14} color={colors.primary} />
                    <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                      Change PIN
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openPinMode("disable")}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Turn off the Vault and ID lock"
                    className="flex-row items-center rounded-full border border-border-strong bg-surface px-3.5 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-sm text-text-secondary">
                      Turn off lock
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : null}

            {pinMode === "none" ? null : (
              <View className="mt-3 rounded-xl border border-border bg-surface-secondary p-3">
                <Text className="font-inter-semibold text-sm text-text-primary">
                  {pinMode === "setup"
                    ? "Choose a PIN"
                    : pinMode === "change"
                      ? "Change your PIN"
                      : "Turn off the lock"}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  {pinMode === "disable"
                    ? "Enter your current PIN to turn the lock off on this device."
                    : pinMode === "change"
                      ? "Enter your current PIN, then pick a new one."
                      : `Pick ${getPinPolicyHint()} You can use biometrics once it is set.`}
                </Text>

                {pinMode === "disable" || pinMode === "change" ? (
                  <>
                    <Text className="mt-3 font-inter-medium text-xs text-text-secondary">
                      Current PIN<Text className="text-error"> *</Text>
                    </Text>
                    <TextInput
                      value={currentPin}
                      onChangeText={(value) => {
                        setCurrentPin(value.replace(/[^0-9]/g, "").slice(0, PIN_MAX_LENGTH));
                        setError(null);
                      }}
                      placeholder="••••"
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={PIN_MAX_LENGTH}
                      editable={!busy}
                      accessibilityLabel="Current PIN"
                      className={pinFieldClass}
                    />
                  </>
                ) : null}

                {pinMode === "disable" ? null : (
                  <>
                    <Text className="mt-3 font-inter-medium text-xs text-text-secondary">
                      New PIN<Text className="text-error"> *</Text>
                    </Text>
                    <TextInput
                      value={newPin}
                      onChangeText={(value) => {
                        setNewPin(value.replace(/[^0-9]/g, "").slice(0, PIN_MAX_LENGTH));
                        setError(null);
                      }}
                      placeholder="••••"
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={PIN_MAX_LENGTH}
                      editable={!busy}
                      accessibilityLabel="New PIN"
                      className={pinFieldClass}
                    />
                    <Text className="mt-3 font-inter-medium text-xs text-text-secondary">
                      Confirm PIN<Text className="text-error"> *</Text>
                    </Text>
                    <TextInput
                      value={confirmPin}
                      onChangeText={(value) => {
                        setConfirmPin(value.replace(/[^0-9]/g, "").slice(0, PIN_MAX_LENGTH));
                        setError(null);
                      }}
                      placeholder="••••"
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={PIN_MAX_LENGTH}
                      editable={!busy}
                      accessibilityLabel="Confirm PIN"
                      className={pinFieldClass}
                    />
                    <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
                      {getPinPolicyHint()}
                    </Text>
                  </>
                )}

                <View className="mt-3 flex-row items-center gap-2">
                  <Pressable
                    onPress={() => void handlePinSave()}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={
                      pinMode === "setup"
                        ? "Save PIN and lock"
                        : pinMode === "change"
                          ? "Save new PIN"
                          : "Turn off lock"
                    }
                    className={cn(
                      "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                      busy && "opacity-60",
                    )}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={colors.surface} />
                    ) : (
                      <Text className="font-inter-semibold text-sm text-white">
                        {pinMode === "setup"
                          ? "Save PIN & lock"
                          : pinMode === "change"
                            ? "Save new PIN"
                            : "Turn off lock"}
                      </Text>
                    )}
                  </Pressable>
                  <Pressable
                    onPress={resetPinForm}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Cancel"
                    className="rounded-xl border border-border-strong bg-surface px-4 py-2.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-sm text-text-secondary">Cancel</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </>
        )}

        {notice ? (
          <Text className="mt-2 font-inter-medium text-xs text-success">{notice}</Text>
        ) : null}
        {error ? (
          <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} />
        ) : null}
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <Text className="font-inter-semibold text-sm text-text-primary">Usage analytics</Text>
        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
          Privacy-first, PII-free product analytics (PostHog). No session replay, no text you type,
          no email or note content. Off means nothing is sent.
        </Text>
        <QuickToggleRow
          label="Share anonymous usage analytics"
          description={
            !analytics.configured
              ? "Not configured in this build — nothing is sent."
              : analytics.enabled
                ? "On — anonymous events only (screens opened, features used)."
                : "Off — nothing is sent."
          }
          value={analytics.configured && analytics.enabled}
          onChange={(next) => {
            analytics.setEnabled(next);
            setNotice(
              next
                ? "Anonymous usage analytics turned on."
                : "Anonymous usage analytics turned off — nothing will be sent.",
            );
            setError(null);
          }}
          disabled={!analytics.configured || !analytics.hydrated}
        />
      </View>

      <SettingsAboutCard />
    </AccordionCard>
  );
}

/** Language picker row (v1.11.0): native label first so any user can find their language. */
function LanguageOptionCard({
  option,
  selected,
  onSelect,
}: {
  option: LanguageOption;
  selected: boolean;
  onSelect: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityLabel={`${option.nativeLabel} (${option.label})`}
      accessibilityState={{ selected }}
      className={cn(
        "flex-row items-center rounded-xl border px-3 py-2.5 active:opacity-80",
        selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
      )}
    >
      <View
        className={cn(
          "mr-3 h-9 w-9 items-center justify-center rounded-xl",
          selected ? "bg-primary" : "bg-surface-secondary",
        )}
      >
        <Text
          className={cn(
            "font-inter-bold text-xs",
            selected ? "text-white" : "text-text-secondary",
          )}
        >
          {option.code.toUpperCase()}
        </Text>
      </View>
      <View className="flex-1 pr-2">
        <Text
          className={cn(
            "font-inter-semibold text-sm",
            selected ? "text-primary" : "text-text-primary",
          )}
        >
          {option.nativeLabel}
        </Text>
        {option.nativeLabel !== option.label ? (
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            {option.label}
          </Text>
        ) : null}
      </View>
      {selected ? (
        <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
      ) : (
        <Ionicons name="ellipse-outline" size={20} color={colors.borderStrong} />
      )}
    </Pressable>
  );
}

function ThemeOptionCard({
  option,
  selected,
  onSelect,
}: {
  option: ThemeDefinition;
  selected: boolean;
  onSelect: () => void;
}) {
  const palette = option.colors;
  const title = option.stepLabel
    ? `${option.stepLabel} · ${option.label}`
    : `${option.label} · Default`;
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityLabel={`${title} theme`}
      accessibilityState={{ selected }}
      className={cn(
        "flex-row items-center rounded-xl border px-3 py-2.5 active:opacity-80",
        selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
      )}
    >
      <View
        className="mr-3 h-14 w-[68px] overflow-hidden rounded-xl border"
        style={{ borderColor: palette.borderStrong, backgroundColor: palette.canvas }}
      >
        <View className="px-1.5 pt-1.5">
          <View
            className="h-6 flex-row items-center rounded-md border px-1.5"
            style={{ borderColor: palette.border, backgroundColor: palette.surface }}
          >
            <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette.primary }} />
            <View
              className="ml-1.5 h-1.5 flex-1 rounded-full"
              style={{ backgroundColor: palette.textSecondary }}
            />
          </View>
          <View className="mt-1.5 flex-row items-center gap-1">
            <View className="h-1.5 w-7 rounded-full" style={{ backgroundColor: palette.primary }} />
            <View
              className="h-1.5 w-3.5 rounded-full"
              style={{ backgroundColor: palette.borderStrong }}
            />
          </View>
        </View>
      </View>
      <View className="flex-1 pr-2">
        <Text
          className={cn(
            "font-inter-semibold text-sm",
            selected ? "text-primary" : "text-text-primary",
          )}
        >
          {title}
        </Text>
        <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
          {option.description}
        </Text>
        <View className="mt-1.5 flex-row items-center gap-1.5">
          <View
            className="h-3 w-3 rounded-full border"
            style={{ backgroundColor: palette.canvas, borderColor: palette.borderStrong }}
          />
          <View className="h-3 w-3 rounded-full" style={{ backgroundColor: palette.primary }} />
          <View
            className="h-3 w-3 rounded-full border"
            style={{ backgroundColor: palette.surface, borderColor: palette.borderStrong }}
          />
          <Text className="ml-1 font-inter-regular text-[10px] text-text-secondary">
            canvas · accent · card
          </Text>
        </View>
      </View>
      {selected ? (
        <Ionicons name="checkmark-circle" size={20} color={palette.primary} />
      ) : (
        <Ionicons name="ellipse-outline" size={20} color={palette.borderStrong} />
      )}
    </Pressable>
  );
}
