import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";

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
import {
  VAULT_ALLOWED_MIME_TYPES,
  formatFileSize,
  validateVaultFile,
} from "@/lib/vaultRules";
import type { VaultFileInput } from "@/lib/vaultStorage";
import { hearthTokens } from "@/theme/tokens";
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
  /**
   * v1.6.1 (QA batch 1): when set, the form is locked to this mode and the
   * Supply | Document toggle is hidden. Vault passes "document" so supplies
   * cannot be created from the Vault flow.
   */
  lockMode?: SupplyDocumentMode | null;
};

export function SupplyDocumentQuickForm({
  initialMode,
  lockMode = null,
  onSaved,
}: SupplyDocumentQuickFormProps) {
  const { createConsumable } = useConsumables();
  const { createDocument, uploadDocument } = useDocuments();

  const [mode, setMode] = useState<SupplyDocumentMode>(lockMode ?? initialMode);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [restockThreshold, setRestockThreshold] = useState("1");
  const [docType, setDocType] = useState<DocumentType>("other");
  const [notes, setNotes] = useState("");
  const [pickedFile, setPickedFile] = useState<VaultFileInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [...VAULT_ALLOWED_MIME_TYPES],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const validation = validateVaultFile({
        mimeType: asset.mimeType ?? null,
        size: asset.size ?? null,
      });
      if (!validation.ok) {
        setFormError(validation.error);
        return;
      }
      setFormError(null);
      setPickedFile({
        uri: asset.uri,
        name: asset.name,
        mimeType: validation.mimeType,
        size: asset.size ?? null,
      });
    } catch {
      setFormError("Could not open the file picker. Please try again.");
    }
  };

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
      if (pickedFile) {
        await uploadDocument({
          title: result.payload.title,
          doc_type: result.payload.doc_type,
          notes: result.payload.notes,
          file: pickedFile,
        });
      } else {
        await createDocument(result.payload);
      }
      onSaved();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the document.");
      setSaving(false);
    }
  };

  return (
    <>
      {formError ? <InlineError message={formError} className="mt-3" /> : null}

      {lockMode === null ? (
        <QuickChoiceRow label="Type" options={MODE_OPTIONS} value={mode} onChange={setMode} />
      ) : null}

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

          <Text className="mt-3 font-inter-medium text-sm text-text-secondary">File</Text>
          {pickedFile ? (
            <View className="mt-1.5 flex-row items-center rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
              <Ionicons
                name="document-attach-outline"
                size={18}
                color={hearthTokens.colors.primary}
              />
              <View className="ml-2 flex-1">
                <Text
                  className="font-inter-semibold text-sm text-text-primary"
                  numberOfLines={1}
                >
                  {pickedFile.name}
                </Text>
                <Text className="font-inter-regular text-xs text-text-secondary">
                  {formatFileSize(pickedFile.size ?? null) ?? "Selected"}
                </Text>
              </View>
              <Pressable
                onPress={() => setPickedFile(null)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Remove selected file"
                className="active:opacity-70"
              >
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={hearthTokens.colors.textSecondary}
                />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={handlePickFile}
              accessibilityRole="button"
              accessibilityLabel="Choose file"
              className="mt-1.5 flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-4 py-2.5 active:opacity-80"
            >
              <Ionicons
                name="cloud-upload-outline"
                size={16}
                color={hearthTokens.colors.primary}
              />
              <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Choose file</Text>
            </Pressable>
          )}

          <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
            Files upload to your private Vault bucket. Without a file, details are saved for
            later.
          </Text>

          <QuickSaveButton label="Save document" saving={saving} onPress={handleSave} />
        </>
      )}
    </>
  );
}
