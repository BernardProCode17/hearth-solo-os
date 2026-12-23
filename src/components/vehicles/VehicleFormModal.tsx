import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  VEHICLE_TYPE_OPTIONS,
  buildVehicleDraft,
  validateVehicleDraft,
  type VehicleDraftInput,
  type VehiclePayload,
} from "@/lib/vehicleRules";
import { hearthTokens } from "@/theme/tokens";
import type { VehicleRow } from "@/types/contracts";

export type VehicleFormModalProps = {
  visible: boolean;
  /** Existing vehicle when editing; null to add a vehicle. */
  vehicle: VehicleRow | null;
  onClose: () => void;
  onSubmit: (payload: VehiclePayload, vehicleId: string | null) => Promise<void>;
  onDelete?: (vehicle: VehicleRow) => Promise<void>;
};

/**
 * Add / Edit vehicle bottom-sheet (Vehicles, v1.3.1): name, type, make/model,
 * plate or serial, insurance + registration renewal dates, last/next service
 * dates, notes, two-step delete.
 */
export function VehicleFormModal({
  visible,
  vehicle,
  onClose,
  onSubmit,
  onDelete,
}: VehicleFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<VehicleDraftInput>(() => buildVehicleDraft(vehicle));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildVehicleDraft(vehicle));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, vehicle?.id, vehicle?.updated_at]);

  const update = <K extends keyof VehicleDraftInput>(key: K, value: VehicleDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;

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
      await onSubmit(validated.payload, vehicle?.id ?? null);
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

            <QuickTextField
              label="Vehicle name"
              value={draft.name}
              onChangeText={(value) => update("name", value)}
              placeholder="e.g. Civic, Commuter bike"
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

            <View className="mt-1">
              <QuickTextField
                label="Make & model (optional)"
                value={draft.makeModel}
                onChangeText={(value) => update("makeModel", value)}
                placeholder="e.g. Honda Civic 2019"
                editable={!busy}
              />
            </View>

            <QuickTextField
              label="Plate or serial (optional)"
              value={draft.plateOrSerial}
              onChangeText={(value) => update("plateOrSerial", value)}
              placeholder="e.g. ABC 123"
              editable={!busy}
            />

            <CalendarDateField
              label="Insurance renewal (optional)"
              value={draft.insuranceRenewalDate}
              onChange={(iso) => update("insuranceRenewalDate", iso)}
              placeholder="Pick the renewal date"
              disabled={busy}
            />

            <CalendarDateField
              label="Registration renewal (optional)"
              value={draft.registrationRenewalDate}
              onChange={(iso) => update("registrationRenewalDate", iso)}
              placeholder="Pick the renewal date"
              disabled={busy}
            />

            <CalendarDateField
              label="Last service (optional)"
              value={draft.lastServiceDate}
              onChange={(iso) => update("lastServiceDate", iso)}
              placeholder="Pick the last service date"
              disabled={busy}
            />

            <CalendarDateField
              label="Next service (optional)"
              value={draft.nextServiceDate}
              onChange={(iso) => update("nextServiceDate", iso)}
              placeholder="Pick the next service date"
              disabled={busy}
            />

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

