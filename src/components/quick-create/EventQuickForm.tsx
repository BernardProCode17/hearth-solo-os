import { useState } from "react";

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { InlineError } from "@/components/ui";
import { useCalendarData } from "@/context/CalendarDataContext";
import { validateEventDraft } from "@/lib/quickCreateRules";
import { getLocalTodayIso } from "@/lib/taskRules";

export function EventQuickForm({ onSaved }: QuickFormProps) {
  const { createEvent } = useCalendarData();

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => getLocalTodayIso());
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSave = async () => {
    if (saving) return;

    const result = validateEventDraft({
      title,
      date,
      startTime,
      endTime,
      allDay,
      location,
      notes,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await createEvent(result.payload);
      onSaved();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the event.");
      setSaving(false);
    }
  };

  return (
    <>
      {formError ? <InlineError message={formError} className="mt-3" /> : null}

      <QuickTextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Dentist appointment"
        required
      />

      <QuickTextField
        label="Date"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
        autoCapitalize="none"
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
          <QuickTextField
            label="Start time"
            value={startTime}
            onChangeText={setStartTime}
            placeholder="HH:MM (24-hour)"
            autoCapitalize="none"
          />
          <QuickTextField
            label="End time"
            value={endTime}
            onChangeText={setEndTime}
            placeholder="HH:MM (optional)"
            autoCapitalize="none"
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

      <QuickSaveButton label="Save event" saving={saving} onPress={handleSave} />
    </>
  );
}
