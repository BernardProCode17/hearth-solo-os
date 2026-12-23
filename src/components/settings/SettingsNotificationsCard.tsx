import { ActivityIndicator, Text, View } from "react-native";

import { QuickToggleRow } from "@/components/quick-create/FormControls";
import { AccordionCard, InlineError, SegmentedControl } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useReminders } from "@/context/RemindersContext";
import {
  REMINDER_LEAD_OPTIONS,
  REMINDER_DEFAULT_LEAD,
  formatReminderWhen,
  getReminderLeadLabel,
  type ReminderLeadKey,
} from "@/lib/reminderRules";
import { hearthTokens } from "@/theme/tokens";

/**
 * Date reminders settings (v1.7.0): master switch + lead time for the
 * device-local reminders fired for vehicle renewals, lease dates, maintenance
 * visits, ID card expiry, and Work schedule dates. Individual dates are turned
 * on with the bell in the Plan Calendar agenda.
 */
const LEAD_SEGMENT_OPTIONS: { value: ReminderLeadKey; label: string }[] = REMINDER_LEAD_OPTIONS.map(
  (option) => ({
    value: option.value,
    label:
      option.value === "off"
        ? "Off"
        : option.value === "1h"
          ? "1h"
          : option.value === "1d"
            ? "1 day"
            : "1 week",
  }),
);

export function SettingsNotificationsCard() {
  const { user } = useAuth();
  const reminders = useReminders();
  const signedIn = user !== null;

  const helper = !reminders.supported
    ? "Available in the Hearth mobile app."
    : !reminders.enabled
      ? `Reminders for dates you bell in the calendar. Currently ${getReminderLeadLabel(reminders.lead).toLowerCase()}.`
      : reminders.infoNote && reminders.schedulingAvailable === false
        ? "Date reminders are on - preference saved."
        : reminders.scheduledCount > 0 && reminders.nextReminderAt
          ? `${reminders.scheduledCount} reminder${reminders.scheduledCount === 1 ? "" : "s"} scheduled · next ${formatReminderWhen(reminders.nextReminderAt)}.`
          : reminders.lead === "off"
            ? "Lead time is Off — choose when reminders should fire."
            : "No upcoming dates belled yet. Tap the bell on a calendar date.";

  const disabled = !signedIn || !reminders.supported || reminders.busy;

  return (
    <AccordionCard
      title="Date reminders"
      icon="notifications-outline"
      right={
        reminders.busy ? (
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
        ) : undefined
      }
    >
      <View className="mt-3">
        <QuickToggleRow
          label="Date reminders"
          description={helper}
          value={reminders.enabled}
          onChange={(next) => void reminders.setEnabled(next)}
          disabled={disabled}
        />
        {reminders.infoNote ? (
          <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
            {reminders.infoNote}
          </Text>
        ) : null}
        {reminders.error ? (
          <InlineError
            message={reminders.error}
            className="mt-2"
            onDismiss={reminders.clearError}
          />
        ) : null}

        <View className="mt-4 border-t border-border pt-3">
          <Text className="font-inter-medium text-sm text-text-secondary">Remind me</Text>
          <SegmentedControl
            options={LEAD_SEGMENT_OPTIONS}
            value={reminders.lead ?? REMINDER_DEFAULT_LEAD}
            onChange={(value) => void reminders.setLead(value as ReminderLeadKey)}
            className="mt-2"
          />
          <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
            All-day dates fire at 9:00 AM local time. Bells in the calendar agenda pick which dates
            remind you.
          </Text>
        </View>
      </View>
    </AccordionCard>
  );
}
