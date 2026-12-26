import { useRef, useState } from "react";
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
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { devLog, getErrorDetail } from "@/lib/devLog";
import { pickPhotosFromLibrary } from "@/lib/photoPicker";
import {
  buildPendingDocumentPath,
  validateDocumentDraft,
  validateSupplyDraft,
  type SupplyDocumentMode,
} from "@/lib/quickCreateRules";
import { getRegionalDocumentTypeOptions } from "@/lib/regionalTypes";
import {
  MAX_VAULT_DOCUMENT_FILES,
  VAULT_ALLOWED_MIME_TYPES,
  buildDocumentTitleForFile,
  formatFileSize,
  validateVaultFile,
} from "@/lib/vaultRules";
import type { VaultFileInput } from "@/lib/vaultStorage";
import { keepwellTokens } from "@/theme/tokens";
import type { DocumentType } from "@/types/contracts";

const MODE_OPTIONS: { value: SupplyDocumentMode; label: string }[] = [
  { value: "supply", label: "Supply" },
  { value: "document", label: "Document" },
];

/** A picked Vault file waiting in the multi-file chip list (v1.14.1). */
type PickedVaultFile = VaultFileInput & { id: string; mimeType: string };

interface VaultFileCandidate {
  uri: string;
  name: string;
  mimeType: string | null;
  size: number | null;
}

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
  const { createDocument, uploadDocuments } = useDocuments();
  const { profile } = useSafety();

  const [mode, setMode] = useState<SupplyDocumentMode>(lockMode ?? initialMode);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [restockThreshold, setRestockThreshold] = useState("1");
  const [docType, setDocType] = useState<DocumentType>("other");
  const [notes, setNotes] = useState("");
  const [pickedFiles, setPickedFiles] = useState<PickedVaultFile[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileIdRef = useRef(0);
  const documentTypeChoices = getRegionalDocumentTypeOptions(profile?.country_code ?? null, docType);
  const filesFull = pickedFiles.length >= MAX_VAULT_DOCUMENT_FILES;

  const nextFileId = () => {
    fileIdRef.current += 1;
    return `vault-file-${Date.now()}-${fileIdRef.current}`;
  };

  /** Validate + append picked files (chips), capped at MAX_VAULT_DOCUMENT_FILES. */
  const addPickedFiles = (candidates: VaultFileCandidate[]) => {
    if (candidates.length === 0) return;
    const remaining = Math.max(0, MAX_VAULT_DOCUMENT_FILES - pickedFiles.length);
    if (remaining === 0) {
      setFormError(`Up to ${MAX_VAULT_DOCUMENT_FILES} files can be uploaded at once.`);
      return;
    }
    const seen = new Set(pickedFiles.map((file) => `${file.uri}:${file.name}`));
    const accepted: PickedVaultFile[] = [];
    let rejected: string | null = null;
    for (const candidate of candidates) {
      const key = `${candidate.uri}:${candidate.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const validation = validateVaultFile({
        mimeType: candidate.mimeType,
        size: candidate.size,
        fileName: candidate.name,
      });
      if (!validation.ok) {
        rejected = rejected ?? validation.error;
        continue;
      }
      accepted.push({
        id: nextFileId(),
        uri: candidate.uri,
        name: candidate.name,
        mimeType: validation.mimeType,
        size: candidate.size,
      });
    }
    const kept = accepted.slice(0, remaining);
    const overflow = accepted.length - kept.length;
    if (kept.length > 0) {
      setPickedFiles((current) => [...current, ...kept]);
    }
    if (rejected) {
      setFormError(rejected);
    } else if (overflow > 0) {
      setFormError(`Up to ${MAX_VAULT_DOCUMENT_FILES} files can be uploaded at once.`);
    } else if (kept.length > 0) {
      setFormError(null);
    }
  };

  const removePickedFile = (id: string) => {
    setPickedFiles((current) => current.filter((file) => file.id !== id));
    setFormError(null);
  };

  const handlePickFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [...VAULT_ALLOWED_MIME_TYPES],
        // v1.14.2: keep the granted content:// URI — Expo Go cannot read the
        // host.exp.exponent/cache/DocumentPicker copies (Missing 'READ'
        // permission), and readPickedFileBytes reads content:// via fetch.
        copyToCacheDirectory: false,
        multiple: true,
      });
      if (result.canceled) return;
      addPickedFiles(
        result.assets.map((asset) => ({
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType ?? null,
          size: asset.size ?? null,
        })),
      );
    } catch (error) {
      devLog("Document picker failed", getErrorDetail(error));
      setFormError("Could not open the file picker. Please try again.");
    }
  };

  const handlePickPhotos = async () => {
    const remaining = MAX_VAULT_DOCUMENT_FILES - pickedFiles.length;
    if (remaining <= 0) {
      setFormError(`Up to ${MAX_VAULT_DOCUMENT_FILES} files can be uploaded at once.`);
      return;
    }
    const picked = await pickPhotosFromLibrary({
      limit: remaining,
      namePrefix: "vault-document",
      permissionMessage: "Allow Keepwell OS to access your photos.",
    });
    if (picked.canceled) return;
    addPickedFiles(
      picked.photos.map((photo) => ({
        uri: photo.uri,
        name: photo.name,
        mimeType: photo.mimeType,
        size: photo.size ?? null,
      })),
    );
    if (picked.error) setFormError(picked.error);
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
      if (pickedFiles.length === 0) {
        await createDocument(result.payload);
        onSaved();
        return;
      }
      const total = pickedFiles.length;
      const inputs = pickedFiles.map((file, index) => ({
        title: buildDocumentTitleForFile(result.payload.title, file.name, index, total),
        doc_type: result.payload.doc_type,
        notes: result.payload.notes,
        file: {
          uri: file.uri,
          name: file.name,
          mimeType: file.mimeType,
          size: file.size ?? null,
        },
      }));
      const outcome = await uploadDocuments(inputs);
      if (outcome.failures.length === 0) {
        onSaved();
        return;
      }
      // Partial success: keep only the files that failed so a retry re-uploads them.
      const failedIds = new Set(
        outcome.failures
          .map((failure) => pickedFiles[failure.index]?.id)
          .filter((id): id is string => Boolean(id)),
      );
      setPickedFiles((current) => current.filter((file) => failedIds.has(file.id)));
      const uploadedCount = outcome.uploaded.length;
      const firstMessage = outcome.failures[0]?.message ?? "Could not upload the document.";
      setFormError(
        uploadedCount > 0 ? `${uploadedCount} of ${total} files uploaded. ${firstMessage}` : firstMessage,
      );
      setSaving(false);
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
            options={documentTypeChoices}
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

          <Text className="mt-3 font-inter-medium text-sm text-text-secondary">
            Files{pickedFiles.length > 0 ? ` (${pickedFiles.length})` : ""}
          </Text>
          {pickedFiles.length > 0 ? (
            <View className="mt-0.5">
              {pickedFiles.map((file) => (
                <View
                  key={file.id}
                  className="mt-1.5 flex-row items-center rounded-xl border border-border bg-surface-secondary px-3 py-2.5"
                >
                  <Ionicons
                    name="document-attach-outline"
                    size={18}
                    color={keepwellTokens.colors.primary}
                  />
                  <View className="ml-2 flex-1">
                    <Text
                      className="font-inter-semibold text-sm text-text-primary"
                      numberOfLines={1}
                    >
                      {file.name}
                    </Text>
                    <Text className="font-inter-regular text-xs text-text-secondary">
                      {formatFileSize(file.size ?? null) ?? "Selected"}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => removePickedFile(file.id)}
                    disabled={saving}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${file.name}`}
                    className="active:opacity-70"
                  >
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={keepwellTokens.colors.textSecondary}
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          <View className="mt-1.5 flex-row gap-2">
            <Pressable
              onPress={() => void handlePickFiles()}
              disabled={saving || filesFull}
              accessibilityRole="button"
              accessibilityLabel="Choose files"
              className={cn(
                "flex-1 flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-3 py-2.5 active:opacity-80",
                (saving || filesFull) && "opacity-60",
              )}
            >
              <Ionicons
                name="cloud-upload-outline"
                size={16}
                color={keepwellTokens.colors.primary}
              />
              <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Choose files</Text>
            </Pressable>
            <Pressable
              onPress={() => void handlePickPhotos()}
              disabled={saving || filesFull}
              accessibilityRole="button"
              accessibilityLabel="Choose photos"
              className={cn(
                "flex-1 flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-3 py-2.5 active:opacity-80",
                (saving || filesFull) && "opacity-60",
              )}
            >
              <Ionicons name="image-outline" size={16} color={keepwellTokens.colors.primary} />
              <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Choose photos</Text>
            </Pressable>
          </View>

          <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
            PDF, JPEG, PNG, WebP or HEIC — up to {MAX_VAULT_DOCUMENT_FILES} files, 20 MB each.
            Files upload to your private Vault bucket. Without a file, details are saved for
            later.
          </Text>

          <QuickSaveButton
            label={
              pickedFiles.length > 1 ? `Upload ${pickedFiles.length} documents` : "Save document"
            }
            saving={saving}
            onPress={handleSave}
          />
        </>
      )}
    </>
  );
}
