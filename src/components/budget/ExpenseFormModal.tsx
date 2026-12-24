import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, FormSheetModal, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { buildExpenseEditDraft, getExpenseCategoryOptions } from "@/lib/expenseRules";
import { validateExpenseDraft } from "@/lib/quickCreateRules";
import type { ExpenseRow, ExpenseStatus, IsoDate } from "@/types/contracts";

export interface ExpenseSavePayload {
  title: string;
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  note: string | null;
  status: ExpenseStatus;
}

export type ExpenseFormModalProps = {
  visible: boolean;
  /** Existing expense when editing; null to add one. */
  expense: ExpenseRow | null;
  todayIso: IsoDate;
  onClose: () => void;
  onSubmit: (payload: ExpenseSavePayload, expenseId: string | null) => Promise<void>;
  onDelete?: (expense: ExpenseRow) => Promise<void>;
};

const STATUS_OPTIONS: { value: ExpenseStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "purchased", label: "Purchased" },
];

/**
 * Add / Edit expense bottom-sheet (v1.9.0, Batch 3): title, amount, category
 * presets (+ custom), date, Planned | Purchased status and a note, with a
 * two-step delete. New expenses default to **Planned** — they only post as
 * spent once the user marks them Purchased.
 */
export function ExpenseFormModal({
  visible,
  expense,
  todayIso,
  onClose,
  onSubmit,
  onDelete,
}: ExpenseFormModalProps) {
  const [draft, setDraft] = useState(() => buildExpenseEditDraft(expense, todayIso));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildExpenseEditDraft(expense, todayIso));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, expense?.id, expense?.updated_at, todayIso]);

  const update = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };


  const busy = saving || deleting;
  const categoryOptions = getExpenseCategoryOptions(draft.category);
  const selectedCategory =
    categoryOptions.find(
      (option) => option.value.toLowerCase() === draft.category.trim().toLowerCase(),
    )?.value ?? null;

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateExpenseDraft(
      {
        title: draft.title,
        amount: draft.amount,
        category: draft.category,
        date: draft.date,
        note: draft.note,
      },
      todayIso,
    );
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ ...validated.payload, status: draft.status }, expense?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this expense.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!expense || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(expense);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this expense.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const planned = draft.status === "planned";

  return (
    <FormSheetModal
      visible={visible}
      onClose={onClose}
      title={expense ? "Edit expense" : "Add expense"}
      closeLabel="Close expense form"
    >
      {error ? <InlineError message={error} className="mb-2" /> : null}

      <QuickTextField
        label="Title"
        value={draft.title}
        onChangeText={(value) => update("title", value)}
        placeholder="e.g. Groceries"
        required
        editable={!busy}
      />

      <QuickTextField
        label="Amount (CAD)"
        value={draft.amount}
        onChangeText={(value) => update("amount", value)}
        placeholder="0.00"
        keyboardType="decimal-pad"
        required
        editable={!busy}
      />

      <OptionChipGroup
        label="Status"
        options={STATUS_OPTIONS}
        value={draft.status}
        onChange={(value) => update("status", value)}
        disabled={busy}
      />
      <Text className="mt-1.5 font-inter-regular text-xs text-text-secondary">
        {planned
          ? "Planned (default) — not posted as spent yet. It counts in Fund → Planned Spend until you mark it purchased."
          : "Already paid — logged as spent now and subtracted from Current Funds."}
      </Text>

      <OptionChipGroup
        label="Category"
        options={categoryOptions}
        value={selectedCategory}
        onChange={(value) => update("category", value)}
        disabled={busy}
      />

      <QuickTextField
        label="Custom category (optional)"
        value={draft.category}
        onChangeText={(value) => update("category", value)}
        placeholder="Or type your own"
        editable={!busy}
      />

      <CalendarDateField
        label={planned ? "Target date" : "Date"}
        value={draft.date}
        onChange={(iso) => update("date", iso)}
        placeholder="Pick a date"
        disabled={busy}
      />

      <QuickTextField
        label="Note (optional)"
        value={draft.note}
        onChangeText={(value) => update("note", value)}
        placeholder="Optional note"
        multiline
        editable={!busy}
      />

      <QuickSaveButton
        label={expense ? "Save changes" : planned ? "Save planned expense" : "Save expense"}
        saving={saving}
        onPress={handleSubmit}
      />

      {expense && onDelete ? (
        confirmDelete ? (
          <View className="mt-3 rounded-xl border border-error bg-error-soft px-3 py-2">
            <Text className="font-inter-medium text-xs text-error">
              Delete this expense? This cannot be undone.
            </Text>
            <View className="mt-2 flex-row items-center justify-end gap-2">
              <Pressable
                onPress={() => setConfirmDelete(false)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Keep expense"
                className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleDelete()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Confirm delete expense"
                className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-xs text-white">
                  {deleting ? "Deleting…" : "Delete expense"}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setConfirmDelete(true)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Delete expense"
            className={cn(
              "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
              busy && "opacity-60",
            )}
          >
            <Text className="font-inter-semibold text-sm text-error">Delete expense</Text>
          </Pressable>
        )
      ) : null}
    </FormSheetModal>
  );
}

