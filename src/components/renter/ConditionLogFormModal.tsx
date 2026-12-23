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
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { ConditionPhotoThumb } from "@/components/renter/ConditionPhotoThumb";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import {
  buildConditionDraft,
  CONDITION_LOG_TYPE_OPTIONS,
  CONDITION_RATING_OPTIONS,
  validateConditionDraft,
  type ConditionDraftInput,
  type ConditionPayload,
} from "@/lib/renterCareRules";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { validateVaultFile } from "@/lib/vaultRules";
import { removeVaultFile, uploadVaultFile, type VaultFileInput } from "@/lib/vaultStorage";
import { hearthTokens } from "@/theme/tokens";
import type { ConditionLogRow, ConditionLogType, IsoDate } from "@/types/contracts";

export type ConditionLogFormModalProps = {
  visible: boolean;
  /** Existing entry when editing; null to add a room entry. */
  log: ConditionLogRow | null;
  defaultLogType: ConditionLogType;
  defaultLeaseId: string | null;
  todayIso: IsoDate;
  onClose: () => void;
  onSubmit: (payload: ConditionPayload, logId: string | null) => Promise<void>;
  onDelete?: (log: ConditionLogRow) => Promise<void>;
};

/**
 * Add / Edit Move-In or Move-Out condition entry. The optional room photo is
 * validated with the Vault rules (6-MIME allowlist / 20 MB) and uploaded to the
 * private `vault` bucket on save; `condition_logs.photo_path` stores the path.
 */
export function ConditionLogFormModal({
  visible,
  log,
  defaultLogType,
  defaultLeaseId,
  todayIso,
  onClose,
  onSubmit,
  onDelete,
}: ConditionLogFormModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [draft, setDraft] = useState<ConditionDraftInput>(() =>
    buildConditionDraft(log, { logType: defaultLogType, todayIso, leaseId: defaultLeaseId }),
  );
  const [pickedPhoto, setPickedPhoto] = useState<VaultFileInput | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(
      buildConditionDraft(log, { logType: defaultLogType, todayIso, leaseId: defaultLeaseId }),
    );
    setPickedPhoto(null);
    setRemovePhoto(false);
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, log?.id, log?.updated_at, defaultLogType, defaultLeaseId, todayIso]);

  const update = <K extends keyof ConditionDraftInput>(key: K, value: ConditionDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;

  const handlePickPhoto = async () => {
    if (busy) return;
    setError(null);
    try {
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError("Allow photo access in your device settings to attach a room photo.");
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const mimeType = asset.mimeType ?? "image/jpeg";
      const check = validateVaultFile({ mimeType, size: asset.fileSize ?? null });
      if (!check.ok) {
        setError(check.error);
        return;
      }
      const extension =
        check.mimeType === "image/png"
          ? "png"
          : check.mimeType === "image/webp"
            ? "webp"
            : check.mimeType.includes("heic") || check.mimeType.includes("heif")
              ? "heic"
              : "jpg";
      setPickedPhoto({
        uri: asset.uri,
        name: asset.fileName ?? `condition-photo-${Date.now()}.${extension}`,
        mimeType: check.mimeType,
        size: asset.fileSize ?? null,
      });
      setRemovePhoto(false);
    } catch {
      setError("Could not open your photo library. Please try again.");
    }
  };

  const handleRemovePhoto = () => {
    if (busy) return;
    setPickedPhoto(null);
    if (draft.photoPath) setRemovePhoto(true);
    setError(null);
  };

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateConditionDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    let uploadedPath: string | null = null;
    try {
      let payload: ConditionPayload = validated.payload;
      if (pickedPhoto) {
        if (!user) throw new Error("Sign in to upload a photo.");
        const uploaded = await uploadVaultFile(user.id, pickedPhoto);
        uploadedPath = uploaded.storage_path;
        payload = { ...payload, photo_path: uploadedPath };
      } else if (removePhoto && payload.photo_path) {
        payload = { ...payload, photo_path: null };
      }
      await onSubmit(payload, log?.id ?? null);
      onClose();
    } catch (submitError) {
      if (uploadedPath) void removeVaultFile(uploadedPath).catch(() => undefined);
      setError(submitError instanceof Error ? submitError.message : "Could not save this entry.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!log || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(log);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this entry.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const showExistingPhoto = Boolean(draft.photoPath) && !removePhoto && !pickedPhoto;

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
          accessibilityLabel="Close condition entry form"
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
              {log ? "Edit room condition" : "Add room condition"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close condition entry form"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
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

            <OptionChipGroup
              label="Log"
              options={CONDITION_LOG_TYPE_OPTIONS}
              value={draft.logType}
              onChange={(value) => update("logType", value)}
              disabled={busy}
            />

            <QuickTextField
              label="Room / area"
              value={draft.roomName}
              onChangeText={(value) => update("roomName", value)}
              placeholder="e.g. Kitchen, Living room, Balcony"
              required
              editable={!busy}
            />

            <OptionChipGroup
              label="Condition rating"
              options={CONDITION_RATING_OPTIONS}
              value={draft.conditionRating}
              onChange={(value) => update("conditionRating", value)}
              disabled={busy}
            />

            <CalendarDateField
              label="Logged date"
              value={draft.loggedDate}
              onChange={(iso) => update("loggedDate", iso)}
              placeholder="Pick the logged date"
              required
              disabled={busy}
            />

            <QuickTextField
              label="Notes (optional)"
              value={draft.notes}
              onChangeText={(value) => update("notes", value)}
              placeholder="Existing damage, scuffs, stains, items left behind"
              multiline
              editable={!busy}
            />

            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Photo (optional)
            </Text>
            <View className="mt-2 flex-row items-center">
              {pickedPhoto ? (
                <Image
                  source={{ uri: pickedPhoto.uri }}
                  style={{ width: 88, height: 88 }}
                  className="rounded-xl border border-border"
                  accessibilityLabel="Selected room photo preview"
                />
              ) : showExistingPhoto && draft.photoPath ? (
                <ConditionPhotoThumb photoPath={draft.photoPath} size={88} />
              ) : (
                <View className="h-[88px] w-[88px] items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface-secondary">
                  <Ionicons
                    name="camera-outline"
                    size={22}
                    color={hearthTokens.colors.textSecondary}
                  />
                </View>
              )}
              <View className="ml-3 flex-1">
                <Pressable
                  onPress={() => void handlePickPhoto()}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={pickedPhoto ? "Change room photo" : "Add room photo"}
                  className={cn(
                    "flex-row items-center justify-center rounded-xl border border-primary bg-surface px-3 py-2 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Ionicons name="image-outline" size={15} color={hearthTokens.colors.primary} />
                  <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                    {pickedPhoto || showExistingPhoto ? "Change photo" : "Add photo"}
                  </Text>
                </Pressable>
                {pickedPhoto || showExistingPhoto ? (
                  <Pressable
                    onPress={handleRemovePhoto}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Remove room photo"
                    className="mt-2 self-start py-1 active:opacity-70"
                  >
                    <Text className="font-inter-semibold text-xs text-error">Remove photo</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
              Stored privately in your Vault (JPG, PNG, WebP, or HEIC, 20 MB max) and attached
              when you save.
            </Text>

            <QuickSaveButton
              label={log ? "Save changes" : "Add room condition"}
              saving={saving}
              onPress={handleSubmit}
            />

            {log && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="flex-1 font-inter-medium text-xs text-error">
                    Delete this entry and its photo?
                  </Text>
                  <Pressable
                    onPress={() => setConfirmDelete(false)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Keep entry"
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDelete()}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Confirm delete entry"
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
                  accessibilityLabel="Delete entry"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete entry</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

