import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  QuickChoiceRow,
  QuickSaveButton,
  QuickTextField,
} from "@/components/quick-create/FormControls";
import { ReminderPicker } from "@/components/reminders/ReminderPicker";
import { CalendarDateField, FormSheetModal, InlineError, TimeField } from "@/components/ui";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTasks } from "@/context/TasksContext";
import { cn } from "@/lib/cn";
import {
  formatReminderWhen,
  getTaskReminderBase,
  sanitizeItemReminders,
  validateItemReminders,
} from "@/lib/itemReminderRules";
import { parseTimeInput, validateTaskDraft } from "@/lib/quickCreateRules";
import type { EnergyLevel, ItemReminder, TaskRecurrence, TaskRow } from "@/types/contracts";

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

export type TaskFormProps = {
  /** Existing task when editing; null to create a new one. */
  task: TaskRow | null;
  /** Called after a successful save or delete (closes the owning sheet). */
  onDone: () => void;
};

/**
 * Task create + edit form body (v1.8.1): title, energy level (priority),
 * category, due date + optional due time, recurrence, notes, and per-item
 * reminders. Shared by the Quick Create sheet (`TaskQuickForm`) and the Edit
 * Task modal so both stay in sync.
 */
export function TaskFormBody({ task, onDone }: TaskFormProps) {
  const { createTask, updateTask, deleteTask } = useTasks();
  const { profile } = useOnboarding();

  const [title, setTitle] = useState(task?.title ?? "");
  const [energy, setEnergy] = useState<EnergyLevel>(
    task?.energy_level ?? profile?.default_energy ?? "medium",
  );
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(task?.recurrence ?? "none");
  const [dueDate, setDueDate] = useState(task?.due_date ?? "");
  const [dueTime, setDueTime] = useState(task?.due_time ?? "");
  const [category, setCategory] = useState(task?.category ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [reminders, setReminders] = useState<ItemReminder[]>(() =>
    sanitizeItemReminders(task?.reminders),
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const baseAt = getTaskReminderBase({
    due_date: dueDate.trim().length > 0 ? dueDate : null,
    due_time: dueTime.trim().length > 0 ? dueTime : null,
  });
  const baseLabel = baseAt ? formatReminderWhen(baseAt) : null;
  const busy = saving || deleting;

  const handleSave = async () => {
    if (busy) return;

    const result = validateTaskDraft({ title, notes, energyLevel: energy, recurrence, dueDate });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    let dueTimeValue: string | null = null;
    if (dueTime.trim().length > 0) {
      const parsedTime = parseTimeInput(dueTime);
      if (parsedTime.value === null) {
        setFormError(parsedTime.error);
        return;
      }
      dueTimeValue = parsedTime.value;
    }

    const reminderError = validateItemReminders(reminders, baseAt);
    if (reminderError) {
      setFormError(reminderError);
      return;
    }

    const payload = {
      ...result.payload,
      due_time: dueTimeValue,
      category: category.trim().length > 0 ? category.trim() : null,
      reminders,
    };

    setFormError(null);
    setSaving(true);
    try {
      if (task) {
        await updateTask(task.id, payload);
      } else {
        await createTask(payload);
      }
      onDone();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the task.");
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task || busy) return;
    setDeleting(true);
    setFormError(null);
    try {
      await deleteTask(task.id);
      onDone();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not delete this task.");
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
        placeholder="e.g. Clean the fridge"
        required
      />

      <QuickChoiceRow
        label="Priority (energy level)"
        options={ENERGY_OPTIONS}
        value={energy}
        onChange={setEnergy}
      />

      <QuickTextField
        label="Category"
        value={category}
        onChangeText={setCategory}
        placeholder="Optional, e.g. Kitchen, Errands"
      />

      <CalendarDateField
        label="Due date (optional)"
        value={dueDate}
        onChange={setDueDate}
        placeholder="Pick a due date"
        allowClear
      />

      {dueDate.trim().length > 0 ? (
        <TimeField
          label="Due time (optional)"
          value={dueTime}
          onChange={setDueTime}
          placeholder="Leave blank for all day"
          allowClear
        />
      ) : null}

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

      <ReminderPicker
        value={reminders}
        onChange={setReminders}
        baseAt={baseAt}
        baseLabel={baseLabel}
        disabled={busy}
      />

      <QuickSaveButton
        label={task ? "Save changes" : "Save task"}
        saving={saving}
        onPress={handleSave}
      />

      {task ? (
        confirmDelete ? (
          <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
            <Text className="flex-1 font-inter-medium text-xs text-error">
              Delete this task? Its reminder notifications are removed too.
            </Text>
            <Pressable
              onPress={() => setConfirmDelete(false)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Keep task"
              className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleDelete()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete task"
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
            accessibilityLabel="Delete task"
            className={cn(
              "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
              busy && "opacity-60",
            )}
          >
            <Text className="font-inter-semibold text-sm text-error">Delete task</Text>
          </Pressable>
        )
      ) : null}
    </>
  );
}

export type TaskFormModalProps = {
  /** Task to edit (null closes the sheet). */
  task: TaskRow | null;
  onClose: () => void;
};

/**
 * Edit Task bottom sheet (v1.8.1): opens prefilled from a task row on Today,
 * Plan (Tasks), and the Plan Calendar agenda. Keyboard-safe via
 * `FormSheetModal` (same shell as the other create / edit sheets).
 */
export function TaskFormModal({ task, onClose }: TaskFormModalProps) {
  return (
    <FormSheetModal
      visible={task !== null}
      onClose={onClose}
      title="Edit task"
      closeLabel="Close task form"
    >
      {task ? <TaskFormBody key={task.id} task={task} onDone={onClose} /> : null}
    </FormSheetModal>
  );
}
