import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import {
  buildMaintenanceDraft,
  MAINTENANCE_CATEGORY_OPTIONS,
  MAINTENANCE_PRIORITY_OPTIONS,
  MAINTENANCE_STATUS_OPTIONS,
  validateMaintenanceDraft,
  type MaintenanceDraftInput,
  type MaintenancePayload,
} from "@/lib/renterCareRules";
import { hearthTokens } from "@/theme/tokens";
import type { IsoDate, MaintenanceRequestRow } from "@/types/contracts";

const CATEGORY_OPTIONS: { value: MaintenanceDraftInput["category"]; label: string }[] = [
  { value: "", label: "None" },
  ...MAINTENANCE_CATEGORY_OPTIONS,
];

export type MaintenanceRequestFormModalProps = {
  visible: boolean;
  /** Existing request when editing; null to add a new one. */
  request: MaintenanceRequestRow | null;
  todayIso: IsoDate;
  onClose: () => void;
  onSubmit: (payload: MaintenancePayload, requestId: string | null) => Promise<void>;
  onDelete?: (request: MaintenanceRequestRow) => Promise<void>;
};

/** Add / Edit maintenance request bottom-sheet modal (More → Maintenance). */
export function MaintenanceRequestFormModal({
  visible,
  request,
  todayIso,
  onClose,
  onSubmit,
  onDelete,
}: MaintenanceRequestFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<MaintenanceDraftInput>(() =>
    buildMaintenanceDraft(request, todayIso),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildMaintenanceDraft(request, todayIso));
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

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateMaintenanceDraft(draft, todayIso);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, request?.id ?? null);
      onClose();
    } catch (submitError) {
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

