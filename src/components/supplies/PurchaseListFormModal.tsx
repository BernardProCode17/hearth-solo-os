import { useState } from "react";
import { Text } from "react-native";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { FormSheetModal, InlineError } from "@/components/ui";
import {
  PURCHASE_LIST_TYPE_OPTIONS,
  validatePurchaseListDraft,
  type PurchaseListPayload,
} from "@/lib/purchaseRules";
import type { PurchaseListRow, PurchaseListType } from "@/types/contracts";

export type PurchaseListFormProps = {
  /** Existing list when editing; null to create a new Purchase List. */
  list: PurchaseListRow | null;
  /** Called after a successful save (closes the owning sheet). */
  onClose: () => void;
  onSubmit: (payload: PurchaseListPayload, listId: string | null) => Promise<void>;
};

/**
 * Purchase List form fields (v1.8.0 extracted so the same form powers the
 * Edit sheet and the Supplies Context Button modal's "Purchase List" tab).
 */
export function PurchaseListForm({ list, onClose, onSubmit }: PurchaseListFormProps) {
  const [name, setName] = useState(list?.name ?? "");
  const [listType, setListType] = useState<PurchaseListType>(list?.list_type ?? "grocery");
  const [notes, setNotes] = useState(list?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (saving) return;
    const validated = validatePurchaseListDraft({ name, listType, notes });
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, list?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save this list.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {error ? <InlineError message={error} className="mb-2" /> : null}

      <QuickTextField
        label="List name"
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError(null);
        }}
        placeholder="e.g. Weekly Groceries, Apartment Setup"
        required
        editable={!saving}
      />

      <OptionChipGroup
        label="List type"
        options={PURCHASE_LIST_TYPE_OPTIONS}
        value={listType}
        onChange={(value) => {
          setListType(value);
          setError(null);
        }}
        disabled={saving}
      />
      <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
        Items added inside this list default to a matching category (you can still pick any other
        category).
      </Text>

      <QuickTextField
        label="Notes (optional)"
        value={notes}
        onChangeText={setNotes}
        placeholder="e.g. Costco run before the weekend"
        multiline
        editable={!saving}
      />

      <QuickSaveButton
        label={list ? "Save changes" : "Create list"}
        saving={saving}
        onPress={handleSubmit}
      />
    </>
  );
}

export type PurchaseListFormModalProps = PurchaseListFormProps & {
  visible: boolean;
};

/** Create / Edit Purchase List bottom-sheet modal (Supplies → Purchase List). */
export function PurchaseListFormModal({
  visible,
  list,
  onClose,
  onSubmit,
}: PurchaseListFormModalProps) {
  return (
    <FormSheetModal
      visible={visible}
      onClose={onClose}
      title={list ? "Edit purchase list" : "New purchase list"}
      closeLabel="Close purchase list form"
    >
      {visible ? <PurchaseListForm list={list} onClose={onClose} onSubmit={onSubmit} /> : null}
    </FormSheetModal>
  );
}
