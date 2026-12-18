import { useState } from "react";
import { Text } from "react-native";

import {
  QuickChoiceRow,
  QuickSaveButton,
  QuickTextField,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { InlineError } from "@/components/ui";
import { useConsumables } from "@/context/ConsumablesContext";
import { useDocuments } from "@/context/DocumentsContext";
import {
  DOCUMENT_TYPE_OPTIONS,
  buildPendingDocumentPath,
  validateDocumentDraft,
  validateSupplyDraft,
  type SupplyDocumentMode,
} from "@/lib/quickCreateRules";
import type { DocumentType } from "@/types/contracts";

const MODE_OPTIONS: { value: SupplyDocumentMode; label: string }[] = [
  { value: "supply", label: "Supply" },
  { value: "document", label: "Document" },
];

const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  id: "ID",
  lease: "Lease",
  insurance: "Insurance",
  medical: "Medical",
  pet: "Pet",
  warranty: "Warranty",
  tax: "Tax",
  other: "Other",
};

const DOCUMENT_TYPE_CHOICES: { value: DocumentType; label: string }[] = DOCUMENT_TYPE_OPTIONS.map(
  (value) => ({ value, label: DOCUMENT_TYPE_LABELS[value] }),
);

export type SupplyDocumentQuickFormProps = QuickFormProps & {
  initialMode: SupplyDocumentMode;
};

export function SupplyDocumentQuickForm({
  initialMode,
  onSaved,
}: SupplyDocumentQuickFormProps) {
  const { createConsumable } = useConsumables();
  const { createDocument } = useDocuments();

  const [mode, setMode] = useState<SupplyDocumentMode>(initialMode);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [restockThreshold, setRestockThreshold] = useState("1");
  const [docType, setDocType] = useState<DocumentType>("other");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSave = async () => {
    if (saving) return;

    if (mode === "supply") {
      const result = validateSupplyDraft({
        name,
        category,
        quantity,
        unit,
        restockThreshold,
      });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setFormError(null);
      setSaving(true);
      try {
        await createConsumable(result.payload);
        onSaved();
      } catch (error) {
        setFormError(error instanceof Error ? error.message : "Could not save the supply.");
        setSaving(false);
      }
      return;
    }

    const result = validateDocumentDraft(
      { title: name, docType, notes },
      buildPendingDocumentPath(),
    );
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await createDocument(result.payload);
      onSaved();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the document.");
      setSaving(false);
    }
  };

  return (
    <>
      {formError ? <InlineError message={formError} className="mt-3" /> : null}

      <QuickChoiceRow label="Type" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      {mode === "supply" ? (
        <>
          <QuickTextField
            label="Name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Dish soap"
            required
          />

          <QuickTextField
            label="Category"
            value={category}
            onChangeText={setCategory}
            placeholder="Optional, e.g. Kitchen"
          />

          <QuickTextField
            label="Quantity"
            value={quantity}
            onChangeText={setQuantity}
            placeholder="1"
            keyboardType="decimal-pad"
          />

          <QuickTextField
            label="Unit"
            value={unit}
            onChangeText={setUnit}
            placeholder="Optional, e.g. bottle"
          />

          <QuickTextField
            label="Restock threshold"
            value={restockThreshold}
            onChangeText={setRestockThreshold}
            placeholder="1"
            keyboardType="decimal-pad"
          />

          <QuickSaveButton label="Save supply" saving={saving} onPress={handleSave} />
        </>
      ) : (
        <>
          <QuickTextField
            label="Document title"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Lease agreement"
            required
          />

          <QuickChoiceRow
            label="Document type"
            options={DOCUMENT_TYPE_CHOICES}
            value={docType}
            onChange={setDocType}
          />

          <QuickTextField
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional details"
            multiline
          />

          <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
            File upload arrives with Vault in [C9] — this saves the document details now.
          </Text>

          <QuickSaveButton label="Save document" saving={saving} onPress={handleSave} />
        </>
      )}
    </>
  );
}
