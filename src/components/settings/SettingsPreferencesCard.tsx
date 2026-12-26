import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickToggleRow } from "@/components/quick-create/FormControls";
import { AccordionCard, Badge, InlineError, SegmentedControl, TimeField } from "@/components/ui";
import { useDigest } from "@/context/DigestContext";
import { useSafety } from "@/context/SafetyContext";
import { hasAdminAccess } from "@/lib/accessTagRules";
import { getDigestErrorMessage, sendTestNotification } from "@/lib/digestNotifications";
import { formatDigestScheduleLabel } from "@/lib/digestRules";
import {
  CURRENCY_LABEL,
  DEFAULT_ENERGY_OPTIONS,
  DEFAULT_QUIET_HOURS_END,
  DEFAULT_QUIET_HOURS_START,
  WEEK_START_OPTIONS,
  getQuietHoursSummary,
  normalizeQuietTime,
  validateQuietHoursDraft,
  type HomePreferencesPatch,
} from "@/lib/settingsRules";
import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";
import type { HomeProfileRow } from "@/types/contracts";

export type SettingsPreferencesCardProps = {
  homeProfile: HomeProfileRow | null;
  signedIn: boolean;
  onUpdate: (patch: HomePreferencesPatch) => Promise<HomeProfileRow>;
};

/**
 * Preferences section (v1.5.1): collapsible AccordionCard wrapping quiet hours
 * (native/TimeField pickers), daily digest, default energy, CAD, and week
 * start. Expanded by default so key controls stay easy to find.
 */
export function SettingsPreferencesCard({
  homeProfile,
  signedIn,
  onUpdate,
}: SettingsPreferencesCardProps) {
  const digest = useDigest();
  const { profile } = useSafety();

  const [quietEnabled, setQuietEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState(DEFAULT_QUIET_HOURS_START);
  const [quietEnd, setQuietEnd] = useState(DEFAULT_QUIET_HOURS_END);
  const [savingQuiet, setSavingQuiet] = useState(false);
  const [quietNotice, setQuietNotice] = useState<string | null>(null);
  const [quietError, setQuietError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testBusy, setTestBusy] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  /** v1.14.1 QA helper: dev builds and admin-tagged accounts only. */
  const showTestNotification = __DEV__ || hasAdminAccess(profile);

  const handleTestNotification = async () => {
    if (testBusy) return;
    setTestBusy(true);
    setTestNotice(null);
    setTestError(null);
    try {
      await sendTestNotification(5);
      setTestNotice("Test notification scheduled — it should appear in 5 seconds.");
    } catch (testFailure) {
      setTestError(getDigestErrorMessage(testFailure));
    } finally {
      setTestBusy(false);
    }
  };

  useEffect(() => {
    const savedStart = normalizeQuietTime(homeProfile?.quiet_hours_start);
    const savedEnd = normalizeQuietTime(homeProfile?.quiet_hours_end);
    setQuietEnabled(Boolean(savedStart && savedEnd));
    setQuietStart(savedStart ?? DEFAULT_QUIET_HOURS_START);
    setQuietEnd(savedEnd ?? DEFAULT_QUIET_HOURS_END);
    setQuietNotice(null);
    setQuietError(null);
  }, [homeProfile?.quiet_hours_start, homeProfile?.quiet_hours_end]);

  const disabled = !signedIn || !homeProfile || savingKey !== null || savingQuiet;
  const quietDisabled = !signedIn || !homeProfile || savingQuiet;

  const savePatch = async (key: string, patch: HomePreferencesPatch) => {
    if (disabled) return;
    setError(null);
    setSavingKey(key);
    try {
      await onUpdate(patch);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save that preference.");
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveQuiet = async () => {
    if (disabled) return;
    setQuietError(null);
    setQuietNotice(null);
    const validated = validateQuietHoursDraft({
      enabled: quietEnabled,
      start: quietStart,
      end: quietEnd,
    });
    if (!validated.ok) {
      setQuietError(validated.error);
      return;
    }
    setSavingQuiet(true);
    try {
      await onUpdate(validated.payload);
      setQuietNotice(quietEnabled ? "Quiet hours saved." : "Quiet hours turned off.");
    } catch (saveError) {
      setQuietError(saveError instanceof Error ? saveError.message : "Could not save quiet hours.");
    } finally {
      setSavingQuiet(false);
    }
  };

  const digestHelper = !digest.supported
    ? "Available in the Keepwell OS mobile app."
    : digest.infoNote && digest.enabled
      ? "Daily digest is on - preference saved."
      : !digest.enabled
        ? "One reminder a day, only when something needs attention."
        : digest.nextDigestAt
          ? `Next reminder: ${formatDigestScheduleLabel(digest.nextDigestAt)}.`
          : "Nothing needs attention right now.";

  return (
    <AccordionCard
      title="Preferences"
      icon="options-outline"
      defaultExpanded
      right={
        savingKey ? <ActivityIndicator size="small" color={keepwellTokens.colors.primary} /> : undefined
      }
    >
      <Text className="mt-3 font-inter-semibold text-sm text-text-primary">Quiet hours</Text>
      <Text className="font-inter-regular text-xs text-text-secondary">
        {getQuietHoursSummary(homeProfile?.quiet_hours_start, homeProfile?.quiet_hours_end)}
      </Text>
      <QuickToggleRow
        label="Enable quiet hours"
        description="The daily digest never fires inside this window."
        value={quietEnabled}
        onChange={(next) => {
          setQuietEnabled(next);
          setQuietNotice(null);
          setQuietError(null);
        }}
        disabled={quietDisabled}
      />
      {quietEnabled ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <TimeField
              label="Starts"
              value={quietStart}
              onChange={setQuietStart}
              disabled={quietDisabled}
            />
          </View>
          <View className="flex-1">
            <TimeField
              label="Ends"
              value={quietEnd}
              onChange={setQuietEnd}
              disabled={quietDisabled}
            />
          </View>
        </View>
      ) : null}
      <Pressable
        onPress={() => void handleSaveQuiet()}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="Save quiet hours"
        className={cn(
          "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
          disabled && "opacity-60",
        )}
      >
        {savingQuiet ? (
          <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
        ) : (
          <Text className="font-inter-semibold text-sm text-primary">Save quiet hours</Text>
        )}
      </Pressable>
      {quietNotice ? (
        <Text className="mt-2 font-inter-medium text-xs text-success">{quietNotice}</Text>
      ) : null}
      {quietError ? (
        <InlineError message={quietError} className="mt-2" onDismiss={() => setQuietError(null)} />
      ) : null}

      <View className="mt-5 border-t border-border pt-4">
        <QuickToggleRow
          label="Daily digest"
          description={digestHelper}
          value={digest.enabled}
          onChange={(next) => void digest.setEnabled(next)}
          disabled={!signedIn || !digest.supported || digest.busy}
        />
        {digest.infoNote ? (
          <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
            {digest.infoNote}
          </Text>
        ) : null}
        {digest.error ? (
          <InlineError message={digest.error} className="mt-2" onDismiss={digest.clearError} />
        ) : null}
        {showTestNotification ? (
          <View className="mt-3 border-t border-border pt-3">
            <Pressable
              onPress={() => void handleTestNotification()}
              disabled={testBusy}
              accessibilityRole="button"
              accessibilityLabel="Send test notification in 5 seconds"
              className={cn(
                "flex-row items-center self-start rounded-full border border-border bg-surface px-3.5 py-1.5 active:opacity-80",
                testBusy && "opacity-60",
              )}
            >
              <Ionicons
                name="notifications-outline"
                size={14}
                color={keepwellTokens.colors.primary}
              />
              <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                {testBusy ? "Scheduling…" : "Send test notification (5s)"}
              </Text>
            </Pressable>
            {testNotice ? (
              <Text className="mt-2 font-inter-medium text-xs text-success">{testNotice}</Text>
            ) : null}
            {testError ? (
              <InlineError
                message={testError}
                className="mt-2"
                onDismiss={() => setTestError(null)}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <Text className="font-inter-medium text-sm text-text-secondary">Default energy</Text>
        <SegmentedControl
          options={DEFAULT_ENERGY_OPTIONS}
          value={homeProfile?.default_energy ?? "medium"}
          onChange={(value) => void savePatch("default_energy", { default_energy: value })}
          className="mt-2"
        />
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          Starting energy for new tasks.
        </Text>
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="font-inter-medium text-sm text-text-secondary">Currency</Text>
            <Text className="mt-1 font-inter-semibold text-sm text-text-primary">
              {CURRENCY_LABEL}
            </Text>
          </View>
          <Badge label="Fixed" tone="neutral" />
        </View>
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <Text className="font-inter-medium text-sm text-text-secondary">Start of week</Text>
        <SegmentedControl
          options={WEEK_START_OPTIONS}
          value={homeProfile?.week_starts_on ?? "sunday"}
          onChange={(value) => void savePatch("week_starts_on", { week_starts_on: value })}
          className="mt-2"
        />
      </View>

      {error ? (
        <InlineError message={error} className="mt-3" onDismiss={() => setError(null)} />
      ) : null}
    </AccordionCard>
  );
}
