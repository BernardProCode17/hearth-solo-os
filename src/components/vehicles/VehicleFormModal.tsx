import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError, PrivateImage } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { inferImageMimeType } from "@/lib/privateImage";
import {
  VEHICLE_TYPE_OPTIONS,
  buildVehicleDraft,
  getVehicleTypeFieldConfig,
  validateVehicleDraft,
  type VehicleDraftInput,
  type VehiclePayload,
} from "@/lib/vehicleRules";
import { VAULT_MAX_BYTES } from "@/lib/vaultRules";
import { keepwellTokens } from "@/theme/tokens";
import type { VehicleRow } from "@/types/contracts";

export interface VehiclePhotoDraft {
  uri: string;
  name: string;
  mimeType: string;
  size: number | null;
}

export type VehicleFormModalProps = {
  visible: boolean;
  /** Existing vehicle when editing; null to add a vehicle. */
  vehicle: VehicleRow | null;
  onClose: () => void;
  /** Saves the vehicle row; resolves with the saved vehicle id. */
  onSubmit: (payload: VehiclePayload, vehicleId: string | null) => Promise<string | null>;
  /** Uploads / removes the private Vault photo once the row exists. */
  onPhotoChange?: (
    vehicleId: string,
    change: { file: VehiclePhotoDraft | null; remove: boolean },
  ) => Promise<void>;
  onDelete?: (vehicle: VehicleRow) => Promise<void>;
};

const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

/**
 * Add / Edit vehicle bottom-sheet (Vehicles, v1.3.1 + v1.9.0 Batch 3):
 * dynamic type fields (Car/truck + Motorcycle: make/model*, plate*, insurance*;
 * E-scooter / Bike / Other: name* only), optional private Vault photo with
 * preview + replace/remove, and two-step delete.
 */
export function VehicleFormModal({
  visible,
  vehicle,
  onClose,
  onSubmit,
  onPhotoChange,
  onDelete,
}: VehicleFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<VehicleDraftInput>(() => buildVehicleDraft(vehicle));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photoFile, setPhotoFile] = useState<VehiclePhotoDraft | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildVehicleDraft(vehicle));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
    setPhotoFile(null);
    setPhotoRemoved(false);
  }, [visible, vehicle?.id, vehicle?.updated_at]);

  const update = <K extends keyof VehicleDraftInput>(key: K, value: VehicleDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;
  const fields = getVehicleTypeFieldConfig(draft.vehicleType);
  const hasStoredPhoto = Boolean(vehicle?.photo_path) && !photoRemoved;

  const handlePickPhoto = async () => {
    if (busy) return;
    setError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;
      const mimeType = inferImageMimeType({ mimeType: asset.mimeType, fileName: asset.fileName ?? asset.uri }) ?? "";
      if (!PHOTO_MIME_TYPES.includes(mimeType)) {
        setError("Choose a JPG, PNG, WebP, or HEIC image.");
        return;
      }
      if (asset.fileSize != null && asset.fileSize > VAULT_MAX_BYTES) {
        setError("Choose an image 20 MB or smaller.");
        return;
      }
      setPhotoFile({
        uri: asset.uri,
        name: asset.fileName ?? `vehicle-${Date.now()}.jpg`,
        mimeType,
        size: asset.fileSize ?? null,
      });
      setPhotoRemoved(false);
    } catch {
      setError("Could not open your photo library. Please try again.");
    }
  };

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateVehicleDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: VehiclePayload = {
        ...validated.payload,
        photo_path: vehicle?.photo_path && !photoRemoved ? vehicle.photo_path : null,
      };
      const savedId = await onSubmit(payload, vehicle?.id ?? null);
      if (savedId && onPhotoChange && (photoFile || photoRemoved)) {
        await onPhotoChange(savedId, {
          file: photoFile,
          remove: photoRemoved && photoFile === null,
        });
      }
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this vehicle.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!vehicle || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(vehicle);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this vehicle.",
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
          accessibilityLabel="Close vehicle form"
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
              {vehicle ? "Edit vehicle" : "Add vehicle"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close vehicle form"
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

            <Text className="mb-1 mt-1 font-inter-medium text-sm text-text-secondary">
              Photo (optional)
            </Text>
            {photoFile ? (
              <View className="flex-row items-center rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
                <Image
                  source={{ uri: photoFile.uri }}
                  style={{ width: 48, height: 48, borderRadius: 10 }}
                  contentFit="cover"
                  accessibilityLabel="Selected vehicle photo"
                />
                <View className="ml-2 flex-1">
                  <Text
                    className="font-inter-semibold text-sm text-text-primary"
                    numberOfLines={1}
                  >
                    New photo selected
                  </Text>
                  <Text className="font-inter-regular text-xs text-text-secondary">
                    Uploads when you save
                  </Text>
                </View>
                <Pressable
                  onPress={() => setPhotoFile(null)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove selected photo"
                  className="active:opacity-70"
                >
                  <Ionicons
                    name="close-circle"
                    size={20}
                    color={keepwellTokens.colors.textSecondary}
                  />
                </Pressable>
              </View>
            ) : hasStoredPhoto && vehicle?.photo_path ? (
              <View className="flex-row items-center rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
                <PrivateImage
                  storagePath={vehicle.photo_path}
                  accessibilityLabel={`${vehicle.name} photo`}
                  compact
                  className="h-12 w-12 rounded-[10px]"
                />
                <Text className="ml-2 flex-1 font-inter-medium text-sm text-text-primary">
                  Photo attached
                </Text>
                <Pressable
                  onPress={() => setPhotoRemoved(true)}
                  disabled={busy}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove vehicle photo"
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 active:opacity-80"
                >
                  <Text className="font-inter-semibold text-xs text-error">Remove</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => void handlePickPhoto()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Add vehicle photo"
                className="flex-row items-center justify-center rounded-xl border border-primary bg-primary-soft px-4 py-2.5 active:opacity-80"
              >
                <Ionicons name="image-outline" size={16} color={keepwellTokens.colors.primary} />
                <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Add photo</Text>
              </Pressable>
            )}
            {hasStoredPhoto && !photoFile ? (
              <Pressable
                onPress={() => void handlePickPhoto()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Replace vehicle photo"
                className="mt-1.5 self-start active:opacity-70"
              >
                <Text className="font-inter-semibold text-xs text-primary">Replace photo</Text>
              </Pressable>
            ) : null}

            <QuickTextField
              label="Vehicle name"
              value={draft.name}
              onChangeText={(value) => update("name", value)}
              placeholder={fields.makeModel ? "e.g. Civic" : "e.g. Commuter e-bike"}
              required
              editable={!busy}
            />

            <OptionChipGroup
              label="Type"
              options={VEHICLE_TYPE_OPTIONS}
              value={draft.vehicleType}
              onChange={(value) => update("vehicleType", value)}
              disabled={busy}
            />

            {fields.makeModel ? (
              <QuickTextField
                label="Make & model"
                value={draft.makeModel}
                onChangeText={(value) => update("makeModel", value)}
                placeholder="e.g. Honda Civic 2019"
                required={fields.requireMakeModel}
                editable={!busy}
              />
            ) : null}

            {fields.plateOrSerial ? (
              <QuickTextField
                label="Plate or serial"
                value={draft.plateOrSerial}
                onChangeText={(value) => update("plateOrSerial", value)}
                placeholder="e.g. ABC 123"
                required={fields.requirePlate}
                editable={!busy}
              />
            ) : null}

            {fields.insurance ? (
              <CalendarDateField
                label={fields.requireInsurance ? "Insurance renewal" : "Insurance renewal (optional)"}
                value={draft.insuranceRenewalDate}
                onChange={(iso) => update("insuranceRenewalDate", iso)}
                placeholder="Pick the renewal date"
                disabled={busy}
              />
            ) : null}

            {fields.registration ? (
              <CalendarDateField
                label="Registration renewal (optional)"
                value={draft.registrationRenewalDate}
                onChange={(iso) => update("registrationRenewalDate", iso)}
                placeholder="Pick the renewal date"
                disabled={busy}
              />
            ) : null}

            {fields.service ? (
              <CalendarDateField
                label="Last service (optional)"
                value={draft.lastServiceDate}
                onChange={(iso) => update("lastServiceDate", iso)}
                placeholder="Pick the last service date"
                disabled={busy}
              />
            ) : null}

            {fields.service ? (
              <CalendarDateField
                label="Next service (optional)"
                value={draft.nextServiceDate}
                onChange={(iso) => update("nextServiceDate", iso)}
                placeholder="Pick the next service date"
                disabled={busy}
              />
            ) : null}

            <QuickTextField
              label="Notes (optional)"
              value={draft.notes}
              onChangeText={(value) => update("notes", value)}
              placeholder="Tire size, shop, parking spot…"
              multiline
              editable={!busy}
            />

            <QuickSaveButton
              label={vehicle ? "Save changes" : "Add vehicle"}
              saving={saving}
              onPress={handleSubmit}
            />

            {vehicle && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="font-inter-medium text-xs text-error">
                    Delete this vehicle? Its renewal and service dates will be removed.
                  </Text>
                  <View className="mt-2 flex-row items-center justify-end gap-2">
                    <Pressable
                      onPress={() => setConfirmDelete(false)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Keep vehicle"
                      className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDelete()}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityLabel="Confirm delete vehicle"
                      className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-white">
                        {deleting ? "Deleting…" : "Delete vehicle"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => setConfirmDelete(true)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Delete vehicle"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete vehicle</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
