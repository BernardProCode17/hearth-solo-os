import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { ReminderPicker } from "@/components/reminders/ReminderPicker";
import { CalendarDateField, FormSheetModal, InlineError, TimeField } from "@/components/ui";
import { useCalendarData } from "@/context/CalendarDataContext";
import { cn } from "@/lib/cn";
import { getLocalDateFromTimestamp } from "@/lib/calendarRules";
import {
  buildReminderBaseAt,
  formatReminderWhen,
  sanitizeItemReminders,
  validateItemReminders,
} from "@/lib/itemReminderRules";
import { validateEventDraft } from "@/lib/quickCreateRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import type { CalendarEventRow, ItemReminder } from "@/types/contracts";

export type EventFormProps = {
  /** Existing event when editing; null to create a new one. */
  event: CalendarEventRow | null;
  /** Called after a successful save or delete (closes the owning sheet). */
  onDone: () => void;
};

/** Local 24-hour "HH:MM" for an ISO timestamp ("" when missing/invalid). */
function getLocalTimeFromTimestamp(timestamp: string | null | undefined): string {
  if (!timestamp) return "";
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
}

/**
 * Calendar event create + edit form body (v1.8.1): title, date, all-day toggle,
 * start/end time, location, notes, and per-item reminders. Shared by the Quick
 * Create sheet (`EventQuickForm`) and the Edit Event modal.
 */
export function EventFormBody({ event, onDone }: EventFormProps) {
  const { createEvent, updateEvent, deleteEvent } = useCalendarData();

  const [title, setTitle] = useState(event?.title ?? "");
  const [date, setDate] = useState(
    () => (event ? (getLocalDateFromTimestamp(event.starts_at) ?? getLocalTodayIso()) : getLocalTodayIso()),
  );
  const [startTime, setStartTime] = useState(() =>
    event && !event.all_day ? getLocalTimeFromTimestamp(event.starts_at) : "",
  );
  const [endTime, setEndTime] = useState(() =>
    event && !event.all_day ? getLocalTimeFromTimestamp(event.ends_at) : "",
  );
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const [location, setLocation] = useState(event?.location ?? "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [reminders, setReminders] = useState<ItemReminder[]>(() =>
    sanitizeItemReminders(event?.reminders),
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const baseAt = buildReminderBaseAt({
    date,
    time: allDay ? null : startTime,
    allDay,
  });
  const baseLabel = baseAt ? formatReminderWhen(baseAt) : null;
  const busy = saving || deleting;

  const handleSave = async () => {
    if (busy) return;

    const result = validateEventDraft({
      title,
      date,
      startTime: allDay ? "" : startTime,
      endTime: allDay ? "" : endTime,
      allDay,
      location,
      notes,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    const reminderError = validateItemReminders(reminders, baseAt);
    if (reminderError) {
      setFormError(reminderError);
      return;
    }

    const payload = { ...result.payload, reminders };

    setFormError(null);
    setSaving(true);
    try {
      if (event) {
        await updateEvent(event.id, payload);
      } else {
        await createEvent(payload);
      }
      onDone();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the event.");
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!event || busy) return;
    setDeleting(true);
    setFormError(null);
    try {
      await deleteEvent(event.id);
      onDone();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not delete this event.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      {formError ? <InlineError message={formError} className="mt-3" /> : null}

      <QuickTextField
        label="Title"
        value={title}
        onChangeText={(next) => {
          setTitle(next);
          setFormError(null);
        }}
        placeholder="e.g. Dentist appointment"
        required
      />

      <CalendarDateField
        label="Date"
        value={date}
        onChange={setDate}
        placeholder="Pick a date"
        required
      />

      <QuickToggleRow
        label="All day"
        description="Skip start and end times"
        value={allDay}
        onChange={setAllDay}
      />

      {!allDay ? (
        <>
          <TimeField label="Start time" value={startTime} onChange={setStartTime} required />
          <TimeField
            label="End time"
            value={endTime}
            onChange={setEndTime}
            placeholder="Optional"
            allowClear
          />
        </>
      ) : null}

      <QuickTextField
        label="Location"
        value={location}
        onChangeText={setLocation}
        placeholder="Optional location"
      />

      <QuickTextField
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="Optional details"
        multiline
      />

      <ReminderPicker
        value={reminders}
        onChange={setReminders}
        baseAt={baseAt}
        baseLabel={baseLabel}
        disabled={busy}
      />

      <QuickSaveButton
        label={event ? "Save changes" : "Save event"}
        saving={saving}
        onPress={handleSave}
      />

      {event ? (
        confirmDelete ? (
          <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
            <Text className="flex-1 font-inter-medium text-xs text-error">
              Delete this event? Its reminder notifications are removed too.
            </Text>
            <Pressable
              onPress={() => setConfirmDelete(false)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Keep event"
              className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleDelete()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete event"
              className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-xs text-white">
                {deleting ? "Deleting…" : "Delete"}
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => setConfirmDelete(true)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Delete event"
            className={cn(
              "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
              busy && "opacity-60",
            )}
          >
            <Text className="font-inter-semibold text-sm text-error">Delete event</Text>
          </Pressable>
        )
      ) : null}
    </>
  );
}

export type EventFormModalProps = {
  /** Event to edit (null closes the sheet). */
  event: CalendarEventRow | null;
  onClose: () => void;
};

/**
 * Edit Calendar event bottom sheet (v1.8.1): opens prefilled from a calendar
 * agenda event row. Keyboard-safe via `FormSheetModal`.
 */
export function EventFormModal({ event, onClose }: EventFormModalProps) {
  return (
    <FormSheetModal
      visible={event !== null}
      onClose={onClose}
      title="Edit event"
      closeLabel="Close event form"
    >
      {event ? <EventFormBody key={event.id} event={event} onDone={onClose} /> : null}
    </FormSheetModal>
  );
}
