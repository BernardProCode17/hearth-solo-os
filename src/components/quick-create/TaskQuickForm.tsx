import { useState } from "react";

import {
  QuickChoiceRow,
  QuickSaveButton,
  QuickTextField,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { InlineError } from "@/components/ui";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTasks } from "@/context/TasksContext";
import { validateTaskDraft } from "@/lib/quickCreateRules";
import type { EnergyLevel, TaskRecurrence } from "@/types/contracts";

const ENERGY_OPTIONS: { value: EnergyLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const RECURRENCE_OPTIONS: { value: TaskRecurrence; label: string }[] = [
  { value: "none", label: "None" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

export function TaskQuickForm({ onSaved }: QuickFormProps) {
  const { createTask } = useTasks();
  const { profile } = useOnboarding();

  const [title, setTitle] = useState("");
  const [energy, setEnergy] = useState<EnergyLevel>(profile?.default_energy ?? "medium");
  const [recurrence, setRecurrence] = useState<TaskRecurrence>("none");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSave = async () => {
    if (saving) return;

    const result = validateTaskDraft({
      title,
      notes,
      energyLevel: energy,
      recurrence,
      dueDate,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await createTask(result.payload);
      onSaved();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the task.");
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
        placeholder="e.g. Clean the fridge"
        required
      />

      <QuickChoiceRow label="Energy level" options={ENERGY_OPTIONS} value={energy} onChange={setEnergy} />

      <QuickTextField
        label="Due date"
        value={dueDate}
        onChangeText={setDueDate}
        placeholder="YYYY-MM-DD (optional)"
        autoCapitalize="none"
      />

      <QuickChoiceRow
        label="Recurrence"
        options={RECURRENCE_OPTIONS}
        value={recurrence}
        onChange={setRecurrence}
      />

      <QuickTextField
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="Optional details"
        multiline
      />

      <QuickSaveButton label="Save task" saving={saving} onPress={handleSave} />
    </>
  );
}
