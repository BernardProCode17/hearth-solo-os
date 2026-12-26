import { useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IdPhotoThumb } from "@/components/ids/IdPhotoThumb";
import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useSafety } from "@/context/SafetyContext";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { getImageExtensionForMime, inferImageMimeType } from "@/lib/privateImage";
import {
  buildIdCardDraft,
  validateIdCardDraft,
  type IdCardDraftInput,
} from "@/lib/idCardRules";
import type { IdCardSavePayload } from "@/lib/idCards";
import { VAULT_ALLOWED_MIME_TYPES, validateVaultFile } from "@/lib/vaultRules";
import { removeVaultFile, uploadVaultFile, type VaultFileInput } from "@/lib/vaultStorage";
import { getRegionalIdCardTypeOptions } from "@/lib/regionalTypes";
import { keepwellTokens } from "@/theme/tokens";
import type { IdCardRow } from "@/types/contracts";

export type IdCardFormModalProps = {
  visible: boolean;
  /** Existing card when editing; null to add a card. */
  card: IdCardRow | null;
  onClose: () => void;
  onSubmit: (payload: IdCardSavePayload, cardId: string | null) => Promise<void>;
  onDelete?: (card: IdCardRow) => Promise<void>;
};

type ScanSide = "front" | "back";

/**
 * Add / Edit ID card bottom-sheet (v1.4). Front/back scans are picked with
 * expo-image-picker (or a PDF via expo-document-picker), validated with the
 * Vault rules (strict 6-MIME allowlist / 20 MB), and uploaded to the private
 * `vault` bucket on save — `id_cards` stores object paths only. The document
 * number stays masked on the wallet tile; it is only editable here.
 */
export function IdCardFormModal({
  visible,
  card,
  onClose,
  onSubmit,
  onDelete,
}: IdCardFormModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [draft, setDraft] = useState<IdCardDraftInput>(() => buildIdCardDraft(card));
  const [pickedFront, setPickedFront] = useState<VaultFileInput | null>(null);
  const [pickedBack, setPickedBack] = useState<VaultFileInput | null>(null);
  const { profile } = useSafety();
  const [removeFront, setRemoveFront] = useState(false);
  const [removeBack, setRemoveBack] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildIdCardDraft(card));
    setPickedFront(null);
    setPickedBack(null);
    setRemoveFront(false);
    setRemoveBack(false);
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, card?.id, card?.updated_at]);

  const update = <K extends keyof IdCardDraftInput>(key: K, value: IdCardDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;

  const setPickedScan = (side: ScanSide, file: VaultFileInput) => {
    if (side === "front") {
      setPickedFront(file);
      setRemoveFront(false);
    } else {
      setPickedBack(file);
      setRemoveBack(false);
    }
  };

  const handlePickImage = async (side: ScanSide) => {
    if (busy) return;
    setError(null);
    try {
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError("Allow photo access in your device settings to attach an ID scan.");
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const mimeType =
        inferImageMimeType({ mimeType: asset.mimeType, fileName: asset.fileName ?? asset.uri }) ??
        "image/jpeg";
      const check = validateVaultFile({ mimeType, size: asset.fileSize ?? null });
      if (!check.ok) {
        setError(check.error);
        return;
      }
      const extension = getImageExtensionForMime(check.mimeType);
      setPickedScan(side, {
        uri: asset.uri,
        name: asset.fileName ?? `id-${side}-${Date.now()}.${extension}`,
        mimeType: check.mimeType,
        size: asset.fileSize ?? null,
      });
    } catch {
      setError("Could not open your photo library. Please try again.");
    }
  };

  const handlePickPdf = async (side: ScanSide) => {
    if (busy) return;
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [...VAULT_ALLOWED_MIME_TYPES],
        // v1.14.2: keep the granted content:// URI — Expo Go cannot read the
        // host.exp.exponent/cache/DocumentPicker copies (Missing 'READ'
        // permission), and readPickedFileBytes reads content:// via fetch.
        copyToCacheDirectory: false,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const check = validateVaultFile({
        mimeType: asset.mimeType ?? null,
        size: asset.size ?? null,
        fileName: asset.name ?? null,
      });
      if (!check.ok) {
        setError(check.error);
        return;
      }
      setPickedScan(side, {
        uri: asset.uri,
        name: asset.name || `id-${side}-${Date.now()}.pdf`,
        mimeType: check.mimeType,
        size: asset.size ?? null,
      });
    } catch {
      setError("Could not open the file picker. Please try again.");
    }
  };

  const handleRemoveScan = (side: ScanSide) => {
    if (busy) return;
    setError(null);
    if (side === "front") {
      setPickedFront(null);
      if (card?.front_photo_path) setRemoveFront(true);
    } else {
      setPickedBack(null);
      if (card?.back_photo_path) setRemoveBack(true);
    }
  };

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateIdCardDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    const uploadedPaths: string[] = [];
    try {
      let frontPath = removeFront ? null : (card?.front_photo_path ?? null);
      let backPath = removeBack ? null : (card?.back_photo_path ?? null);
      if (pickedFront || pickedBack) {
        if (!user) throw new Error("Sign in to upload ID scans.");
      }
      if (pickedFront) {
        const uploaded = await uploadVaultFile(user!.id, pickedFront);
        uploadedPaths.push(uploaded.storage_path);
        frontPath = uploaded.storage_path;
      }
      if (pickedBack) {
        const uploaded = await uploadVaultFile(user!.id, pickedBack);
        uploadedPaths.push(uploaded.storage_path);
        backPath = uploaded.storage_path;
      }
      await onSubmit(
        { ...validated.payload, front_photo_path: frontPath, back_photo_path: backPath },
        card?.id ?? null,
      );
      onClose();
    } catch (submitError) {
      // Best-effort cleanup of scans uploaded in this attempt.
      for (const path of uploadedPaths) {
        void removeVaultFile(path).catch(() => undefined);
      }
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this ID card.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!card || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(card);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this ID card.",
      );
    } finally {
      setDeleting(false);
    }
  };


  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={MODAL_KAV_BEHAVIOR}
        style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close ID card form"
          className="absolute inset-0"
        />
        <View
          className="max-h-[90%] overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">
              {card ? "Edit ID card" : "Add ID card"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close ID card form"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={KEYBOARD_DISMISS_MODE}
            showsVerticalScrollIndicator={false}
          >
            {error ? <InlineError message={error} className="mb-2" /> : null}

            <QuickTextField
              label="Label"
              value={draft.label}
              onChangeText={(value) => update("label", value)}
              placeholder="e.g. My passport"
              required
              editable={!busy}
            />

            <OptionChipGroup
              label="ID type"
              options={getRegionalIdCardTypeOptions(profile?.country_code ?? null, draft.cardType)}
              value={draft.cardType}
              onChange={(value) => update("cardType", value)}
              disabled={busy}
            />

            <View className="mt-1">
              <QuickTextField
                label="Holder name (optional)"
                value={draft.holderName}
                onChangeText={(value) => update("holderName", value)}
                placeholder="Name printed on the ID"
                editable={!busy}
              />
            </View>

            <QuickTextField
              label="Document number (optional)"
              value={draft.documentNumber}
              onChangeText={(value) => update("documentNumber", value)}
              placeholder="Stored privately — masked on the card"
              autoCapitalize="none"
              editable={!busy}
            />

            <QuickTextField
              label="Issuing region / country (optional)"
              value={draft.issuingRegion}
              onChangeText={(value) => update("issuingRegion", value)}
              placeholder="e.g. British Columbia, Canada"
              editable={!busy}
            />

            <CalendarDateField
              label="Issue date (optional)"
              value={draft.issueDate}
              onChange={(iso) => update("issueDate", iso)}
              placeholder="Pick the issue date"
              disabled={busy}
            />

            <CalendarDateField
              label="Expiry date (optional)"
              value={draft.expiryDate}
              onChange={(iso) => update("expiryDate", iso)}
              placeholder="Pick the expiry date"
              disabled={busy}
              helperText="Cards expiring within 90 days show an “Expiring soon” warning."
            />

            <QuickTextField
              label="Notes (optional)"
              value={draft.notes}
              onChangeText={(value) => update("notes", value)}
              placeholder="Renewal reminders, office location, appointment number…"
              multiline
              editable={!busy}
            />


            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Front scan (optional)
            </Text>
            <View className="mt-2 flex-row items-center">
              {pickedFront ? (
                <Image
                  source={{ uri: pickedFront.uri }}
                  style={{ width: 96, height: 64 }}
                  className="rounded-xl border border-border"
                  accessibilityLabel="Selected front scan preview"
                />
              ) : card?.front_photo_path && !removeFront ? (
                <IdPhotoThumb
                  filePath={card.front_photo_path}
                  sideLabel="front"
                  width={96}
                  height={64}
                />
              ) : (
                <View className="h-16 w-24 items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-secondary">
                  <Ionicons name="images-outline" size={20} color={keepwellTokens.colors.textSecondary} />
                </View>
              )}
              <View className="ml-3 flex-1">
                <Pressable
                  onPress={() => void handlePickImage("front")}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={pickedFront ? "Change front scan" : "Add front scan"}
                  className={cn(
                    "flex-row items-center justify-center rounded-xl border border-primary bg-surface px-3 py-2 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Ionicons name="image-outline" size={15} color={keepwellTokens.colors.primary} />
                  <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                    {pickedFront || (card?.front_photo_path && !removeFront)
                      ? "Change image"
                      : "Pick image"}
                  </Text>
                </Pressable>
                <View className="mt-2 flex-row items-center gap-4">
                  <Pressable
                    onPress={() => void handlePickPdf("front")}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Pick front scan PDF"
                    className="py-1 active:opacity-70"
                  >
                    <Text className="font-inter-semibold text-xs text-primary">Pick PDF</Text>
                  </Pressable>
                  {pickedFront || (card?.front_photo_path && !removeFront) ? (
                    <Pressable
                      onPress={() => handleRemoveScan("front")}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Remove front scan"
                      className="py-1 active:opacity-70"
                    >
                      <Text className="font-inter-semibold text-xs text-error">Remove</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>


            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Back scan (optional)
            </Text>
            <View className="mt-2 flex-row items-center">
              {pickedBack ? (
                <Image
                  source={{ uri: pickedBack.uri }}
                  style={{ width: 96, height: 64 }}
                  className="rounded-xl border border-border"
                  accessibilityLabel="Selected back scan preview"
                />
              ) : card?.back_photo_path && !removeBack ? (
                <IdPhotoThumb
                  filePath={card.back_photo_path}
                  sideLabel="back"
                  width={96}
                  height={64}
                />
              ) : (
                <View className="h-16 w-24 items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-secondary">
                  <Ionicons name="images-outline" size={20} color={keepwellTokens.colors.textSecondary} />
                </View>
              )}
              <View className="ml-3 flex-1">
                <Pressable
                  onPress={() => void handlePickImage("back")}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={pickedBack ? "Change back scan" : "Add back scan"}
                  className={cn(
                    "flex-row items-center justify-center rounded-xl border border-primary bg-surface px-3 py-2 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Ionicons name="image-outline" size={15} color={keepwellTokens.colors.primary} />
                  <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                    {pickedBack || (card?.back_photo_path && !removeBack)
                      ? "Change image"
                      : "Pick image"}
                  </Text>
                </Pressable>
                <View className="mt-2 flex-row items-center gap-4">
                  <Pressable
                    onPress={() => void handlePickPdf("back")}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Pick back scan PDF"
                    className="py-1 active:opacity-70"
                  >
                    <Text className="font-inter-semibold text-xs text-primary">Pick PDF</Text>
                  </Pressable>
                  {pickedBack || (card?.back_photo_path && !removeBack) ? (
                    <Pressable
                      onPress={() => handleRemoveScan("back")}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Remove back scan"
                      className="py-1 active:opacity-70"
                    >
                      <Text className="font-inter-semibold text-xs text-error">Remove</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
            <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
              Scans are stored privately in your Vault (JPG, PNG, WebP, HEIC, or PDF — 20 MB max),
              masked on the card, and attached when you save.
            </Text>


            <QuickSaveButton
              label={card ? "Save changes" : "Add ID card"}
              saving={saving}
              onPress={handleSubmit}
            />

            {card && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="font-inter-medium text-xs text-error">
                    Delete this ID card? The card and its private Vault scans will be removed.
                  </Text>
                  <View className="mt-2 flex-row items-center justify-end gap-2">
                    <Pressable
                      onPress={() => setConfirmDelete(false)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Keep ID card"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDelete()}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Confirm delete ID card"
                      className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-white">
                        {deleting ? "Deleting…" : "Delete ID card"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => setConfirmDelete(true)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Delete ID card"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete ID card</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

