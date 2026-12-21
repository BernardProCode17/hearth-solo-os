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
import { MaintenancePhotoThumb } from "@/components/renter/MaintenancePhotoThumb";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/cn";
import {
  buildMaintenanceDraft,
  MAINTENANCE_CATEGORY_OPTIONS,
  MAINTENANCE_PRIORITY_OPTIONS,
  MAINTENANCE_STATUS_OPTIONS,
  validateMaintenanceDraft,
  type MaintenanceDraftInput,
  type MaintenancePayload,
} from "@/lib/renterCareRules";
import { invalidateSignedUrl } from "@/lib/signedUrlCache";
import { MAX_MAINTENANCE_PHOTOS, validateVaultFile } from "@/lib/vaultRules";
import { removeVaultFile, removeVaultFiles, uploadVaultFile } from "@/lib/vaultStorage";
import { hearthTokens } from "@/theme/tokens";
import type { IsoDate, MaintenanceRequestRow } from "@/types/contracts";

const CATEGORY_OPTIONS: { value: MaintenanceDraftInput["category"]; label: string }[] = [
  { value: "", label: "None" },
  ...MAINTENANCE_CATEGORY_OPTIONS,
];

type PickedPhoto = {
  uri: string;
  name: string;
  mimeType: string | null;
  size: number | null;
};

export type MaintenanceRequestFormModalProps = {
  visible: boolean;
  /** Existing request when editing; null to add a new one. */
  request: MaintenanceRequestRow | null;
  todayIso: IsoDate;
  onClose: () => void;
  onSubmit: (payload: MaintenancePayload, requestId: string | null) => Promise<void>;
  onDelete?: (request: MaintenanceRequestRow) => Promise<void>;
};

/**
 * Add / Edit maintenance request bottom-sheet modal (More → Maintenance,
 * v1.5 UI 3): existing fields plus up to 6 photos stored ONLY in the private
 * `vault` bucket under `<uid>/maintenance/` (6-MIME / 20 MB allowlist, signed
 * URLs only). New photos upload on save (compensated on failure); photos
 * removed while editing are deleted best-effort after the row update succeeds.
 */
export function MaintenanceRequestFormModal({
  visible,
  request,
  todayIso,
  onClose,
  onSubmit,
  onDelete,
}: MaintenanceRequestFormModalProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [draft, setDraft] = useState<MaintenanceDraftInput>(() =>
    buildMaintenanceDraft(request, todayIso),
  );
  const [pickedPhotos, setPickedPhotos] = useState<PickedPhoto[]>([]);
  const [removedPaths, setRemovedPaths] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildMaintenanceDraft(request, todayIso));
    setPickedPhotos([]);
    setRemovedPaths([]);
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, request?.id, request?.updated_at, todayIso]);

  const update = <K extends keyof MaintenanceDraftInput>(
    key: K,
    value: MaintenanceDraftInput[K],
  ) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;
  const keptPaths = draft.photoPaths.filter((path) => !removedPaths.includes(path));
  const totalPhotos = keptPaths.length + pickedPhotos.length;

  const handlePickPhotos = async () => {
    if (busy) return;
    setError(null);
    const remaining = MAX_MAINTENANCE_PHOTOS - totalPhotos;
    if (remaining <= 0) {
      setError(`Keep up to ${MAX_MAINTENANCE_PHOTOS} photos per request.`);
      return;
    }
    try {
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError("Allow photo access in your device settings to attach maintenance photos.");
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        allowsMultipleSelection: true,
        selectionLimit: remaining,
      });
      if (result.canceled) return;
      const next: PickedPhoto[] = [];
      let rejected: string | null = null;
      for (const asset of result.assets) {
        const mimeType = asset.mimeType ?? "image/jpeg";
        const check = validateVaultFile({ mimeType, size: asset.fileSize ?? null });
        if (!check.ok) {
          rejected = rejected ?? check.error;
          continue;
        }
        const extension =
          check.mimeType === "image/png"
            ? "png"
            : check.mimeType === "image/webp"
              ? "webp"
              : check.mimeType.includes("heic") || check.mimeType.includes("heif")
                ? "heic"
                : "jpg";
        next.push({
          uri: asset.uri,
          name: asset.fileName ?? `maintenance-photo-${Date.now()}.${extension}`,
          mimeType: check.mimeType,
          size: asset.fileSize ?? null,
        });
      }
      if (next.length > 0) {
        setPickedPhotos((current) => [...current, ...next].slice(0, MAX_MAINTENANCE_PHOTOS));
      }
      if (rejected) setError(rejected);
    } catch {
      setError("Could not open your photo library. Please try again.");
    }
  };

  const handleRemoveExisting = (path: string) => {
    if (busy) return;
    setRemovedPaths((current) => (current.includes(path) ? current : [...current, path]));
    setError(null);
  };

  const handleRemovePicked = (index: number) => {
    if (busy) return;
    setPickedPhotos((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setError(null);
  };

  const handleSubmit = async () => {
    if (busy) return;
    if (totalPhotos > MAX_MAINTENANCE_PHOTOS) {
      setError(`Keep up to ${MAX_MAINTENANCE_PHOTOS} photos per request.`);
      return;
    }
    const validated = validateMaintenanceDraft({ ...draft, photoPaths: keptPaths }, todayIso);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    const uploadedPaths: string[] = [];
    try {
      if (pickedPhotos.length > 0) {
        if (!user) throw new Error("Sign in to upload maintenance photos.");
        for (const photo of pickedPhotos) {
          const uploaded = await uploadVaultFile(user.id, photo, { folder: "maintenance" });
          uploadedPaths.push(uploaded.storage_path);
        }
      }
      const payload: MaintenancePayload = {
        ...validated.payload,
        photo_paths: [...keptPaths, ...uploadedPaths],
      };
      await onSubmit(payload, request?.id ?? null);
      // Photos removed while editing: delete best-effort after the row saved.
      for (const path of removedPaths) {
        invalidateSignedUrl(path);
        void removeVaultFile(path).catch(() => undefined);
      }
      onClose();
    } catch (submitError) {
      if (uploadedPaths.length > 0) void removeVaultFiles(uploadedPaths).catch(() => undefined);
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this request.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!request || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(request);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this request.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close maintenance request form"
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
              {request ? "Edit request" : "New maintenance request"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close maintenance request form"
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
            showsVerticalScrollIndicator={false}
          >
            {error ? <InlineError message={error} className="mb-2" /> : null}

            <QuickTextField
              label="Request title"
              value={draft.title}
              onChangeText={(value) => update("title", value)}
              placeholder="e.g. Kitchen sink leaking"
              required
              editable={!busy}
            />

            <OptionChipGroup
              label="Category"
              options={CATEGORY_OPTIONS}
              value={draft.category}
              onChange={(value) => update("category", value)}
              disabled={busy}
            />

            <OptionChipGroup
              label="Priority"
              options={MAINTENANCE_PRIORITY_OPTIONS}
              value={draft.priority}
              onChange={(value) => update("priority", value)}
              disabled={busy}
            />

            <OptionChipGroup
              label="Status"
              options={MAINTENANCE_STATUS_OPTIONS}
              value={draft.status}
              onChange={(value) => update("status", value)}
              disabled={busy}
            />

            <QuickTextField
              label="Room / location (optional)"
              value={draft.locationRoom}
              onChangeText={(value) => update("locationRoom", value)}
              placeholder="e.g. Kitchen, bathroom"
              editable={!busy}
            />

            <QuickTextField
              label="Description (optional)"
              value={draft.description}
              onChangeText={(value) => update("description", value)}
              placeholder="What's wrong, when it started, access notes"
              multiline
              editable={!busy}
            />

            <QuickTextField
              label="Landlord contact (optional)"
              value={draft.landlordContact}
              onChangeText={(value) => update("landlordContact", value)}
              placeholder="Name, phone, or email"
              editable={!busy}
            />

            <CalendarDateField
              label="Submitted date (optional)"
              value={draft.submittedDate}
              onChange={(iso) => update("submittedDate", iso)}
              placeholder="Pick the submitted date"
              disabled={busy}
            />

            <CalendarDateField
              label="Scheduled visit date (optional)"
              value={draft.scheduledDate}
              onChange={(iso) => update("scheduledDate", iso)}
              placeholder="Pick the scheduled date"
              disabled={busy}
            />

            <CalendarDateField
              label="Resolved date (optional)"
              value={draft.resolvedDate}
              onChange={(iso) => update("resolvedDate", iso)}
              placeholder="Pick the resolved date"
              disabled={busy}
              helperText="Setting status to Resolved with this blank stamps today."
            />

            <QuickTextField
              label="Cost estimate (optional)"
              value={draft.costEstimate}
              onChangeText={(value) => update("costEstimate", value)}
              placeholder="e.g. 150.00"
              keyboardType="decimal-pad"
              editable={!busy}
            />

            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Photos (optional)
            </Text>
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Up to {MAX_MAINTENANCE_PHOTOS} photos ({totalPhotos}/{MAX_MAINTENANCE_PHOTOS}) — stored
              privately in your Vault and shown through short-lived signed links.
            </Text>
            {totalPhotos > 0 ? (
              <View className="mt-2 flex-row flex-wrap gap-3">
                {keptPaths.map((path) => (
                  <MaintenancePhotoThumb
                    key={path}
                    photoPath={path}
                    size={72}
                    onRemove={() => handleRemoveExisting(path)}
                  />
                ))}
                {pickedPhotos.map((photo, index) => (
                  <View key={`${photo.uri}-${index}`} style={{ width: 72, height: 72 }}>
                    <Image
                      source={{ uri: photo.uri }}
                      style={{ width: 72, height: 72 }}
                      resizeMode="cover"
                      className="rounded-xl border border-border"
                      accessibilityLabel="Selected maintenance photo"
                    />
                    <Pressable
                      onPress={() => handleRemovePicked(index)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Remove selected photo"
                      hitSlop={8}
                      className="h-6 w-6 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
                      style={{ position: "absolute", right: -6, top: -6 }}
                    >
                      <Text className="font-inter-bold text-xs text-error">×</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            <Pressable
              onPress={() => void handlePickPhotos()}
              disabled={busy || totalPhotos >= MAX_MAINTENANCE_PHOTOS}
              accessibilityRole="button"
              accessibilityLabel="Add maintenance photo"
              className={cn(
                "mt-3 flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80",
                (busy || totalPhotos >= MAX_MAINTENANCE_PHOTOS) && "opacity-50",
              )}
            >
              <Ionicons name="image-outline" size={15} color={hearthTokens.colors.primary} />
              <Text className="ml-1 font-inter-semibold text-sm text-primary">Add photo</Text>
            </Pressable>

            <QuickSaveButton
              label={request ? "Save changes" : "Add request"}
              saving={saving}
              onPress={handleSubmit}
            />

            {request && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="flex-1 font-inter-medium text-xs text-error">
                    Delete this request?
                  </Text>
                  <Pressable
                    onPress={() => setConfirmDelete(false)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Keep request"
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDelete()}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Confirm delete request"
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
                  accessibilityLabel="Delete request"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete request</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

