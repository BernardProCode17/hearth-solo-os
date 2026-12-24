import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, FormSheetModal, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  OTHER_INCOME_CATEGORY_OPTIONS,
  buildIncomeDraft,
  validateIncomeDraft,
  type IncomeDraftInput,
  type IncomePayload,
} from "@/lib/incomeRules";
import type { IncomeEntryRow, IsoDate } from "@/types/contracts";

export type IncomeEntryFormModalProps = {
  visible: boolean;
  /** Existing entry when editing; null to add one. */
  entry: IncomeEntryRow | null;
  todayIso: IsoDate;
  onClose: () => void;
  onSubmit: (payload: IncomePayload, entryId: string | null) => Promise<void>;
  onDelete?: (entry: IncomeEntryRow) => Promise<void>;
};

/**
 * Add / Edit other income bottom-sheet (v1.9.0, Batch 3): the jobless-income
 * path — name, category (benefits, freelance / gig, rental, investment, gift,
 * refund, other), amount, received date and notes, with a two-step delete.
 * Entries are stored in `income_entries` (migration 022) and feed Work plus
 * Budget → ExIn.
 */
export function IncomeEntryFormModal({
  visible,
  entry,
  todayIso,
  onClose,
  onSubmit,
  onDelete,
}: IncomeEntryFormModalProps) {
  const [draft, setDraft] = useState<IncomeDraftInput>(() => buildIncomeDraft(entry, todayIso));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildIncomeDraft(entry, todayIso));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, entry?.id, entry?.updated_at, todayIso]);

  const update = <K extends keyof IncomeDraftInput>(key: K, value: IncomeDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateIncomeDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, entry?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this income.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!entry || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(entry);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this income.",
      );
    } finally {
      setDeleting(false);
    }
  };


  return (
    <FormSheetModal
      visible={visible}
      onClose={onClose}
      title={entry ? "Edit income" : "Add income"}
      closeLabel="Close income form"
    >
      {error ? <InlineError message={error} className="mb-2" /> : null}

      <QuickTextField
        label="Income name"
        value={draft.label}
        onChangeText={(value) => update("label", value)}
        placeholder="e.g. ODSP payment, Freelance invoice"
        required
        editable={!busy}
      />

      <OptionChipGroup
        label="Category"
        options={OTHER_INCOME_CATEGORY_OPTIONS}
        value={draft.category}
        onChange={(value) => update("category", value)}
        disabled={busy}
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

      <CalendarDateField
        label="Received on"
        value={draft.receivedOn}
        onChange={(iso) => update("receivedOn", iso)}
        placeholder="Pick the date you received it"
        disabled={busy}
      />

      <QuickTextField
        label="Notes (optional)"
        value={draft.notes}
        onChangeText={(value) => update("notes", value)}
        placeholder="Reference number, who paid, one-off or recurring…"
        multiline
        editable={!busy}
      />

      <QuickSaveButton
        label={entry ? "Save changes" : "Add income"}
        saving={saving}
        onPress={handleSubmit}
      />

      {entry && onDelete ? (
        confirmDelete ? (
          <View className="mt-3 rounded-xl border border-error bg-error-soft px-3 py-2">
            <Text className="font-inter-medium text-xs text-error">
              Delete this income entry? This cannot be undone.
            </Text>
            <View className="mt-2 flex-row items-center justify-end gap-2">
              <Pressable
                onPress={() => setConfirmDelete(false)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Keep income entry"
                className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleDelete()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Confirm delete income entry"
                className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
              >
                <Text className="font-inter-semibold text-xs text-white">
                  {deleting ? "Deleting…" : "Delete income"}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setConfirmDelete(true)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Delete income entry"
            className={cn(
              "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
              busy && "opacity-60",
            )}
          >
            <Text className="font-inter-semibold text-sm text-error">Delete income</Text>
          </Pressable>
        )
      ) : null}
    </FormSheetModal>
  );
}
