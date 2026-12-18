import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { QuickTextField, QuickToggleRow } from "@/components/quick-create/FormControls";
import { Badge, Card, InlineError, SegmentedControl } from "@/components/ui";
import { useDigest } from "@/context/DigestContext";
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
import { hearthTokens } from "@/theme/tokens";
import type { HomeProfileRow } from "@/types/contracts";

export type SettingsPreferencesCardProps = {
  homeProfile: HomeProfileRow | null;
  signedIn: boolean;
  onUpdate: (patch: HomePreferencesPatch) => Promise<HomeProfileRow>;
};

/** Preferences card: quiet hours, daily digest, default energy, CAD, week start. */
export function SettingsPreferencesCard({
  homeProfile,
  signedIn,
  onUpdate,
}: SettingsPreferencesCardProps) {
  const digest = useDigest();

  const [quietEnabled, setQuietEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState(DEFAULT_QUIET_HOURS_START);
  const [quietEnd, setQuietEnd] = useState(DEFAULT_QUIET_HOURS_END);
  const [savingQuiet, setSavingQuiet] = useState(false);
  const [quietNotice, setQuietNotice] = useState<string | null>(null);
  const [quietError, setQuietError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    ? "Daily digest notifications are available in the mobile app (iOS/Android)."
    : digest.infoNote && digest.enabled
      ? "Daily digest is on — preference saved."
      : !digest.enabled
        ? "One calm reminder a day, only when tasks or bills need attention. Skips quiet hours."
        : digest.nextDigestAt
          ? `Next reminder: ${formatDigestScheduleLabel(digest.nextDigestAt)}.`
          : "Nothing needs attention right now — no reminder scheduled.";

  return (
    <Card className="mt-4">
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-semibold text-base text-text-primary">Preferences</Text>
        {savingKey ? (
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
        ) : null}
      </View>

      <Text className="mt-4 font-inter-semibold text-sm text-text-primary">Quiet hours</Text>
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
        disabled={!signedIn || !homeProfile || savingQuiet}
      />
      {quietEnabled ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <QuickTextField
              label="Starts"
              value={quietStart}
              onChangeText={setQuietStart}
              placeholder="22:00"
              autoCapitalize="none"
            />
          </View>
          <View className="flex-1">
            <QuickTextField
              label="Ends"
              value={quietEnd}
              onChangeText={setQuietEnd}
              placeholder="07:00"
              autoCapitalize="none"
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
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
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
          Used as the starting energy level for new tasks.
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
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          Hearth budgets and expenses are in CAD for v1.
        </Text>
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <Text className="font-inter-medium text-sm text-text-secondary">Start of week</Text>
        <SegmentedControl
          options={WEEK_START_OPTIONS}
          value={homeProfile?.week_starts_on ?? "sunday"}
          onChange={(value) => void savePatch("week_starts_on", { week_starts_on: value })}
          className="mt-2"
        />
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          Applied to the Plan calendar immediately.
        </Text>
      </View>

      {error ? (
        <InlineError message={error} className="mt-3" onDismiss={() => setError(null)} />
      ) : null}
    </Card>
  );
}
