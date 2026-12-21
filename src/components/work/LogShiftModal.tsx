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
import { InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  buildShiftDraft,
  validateShiftDraft,
  type ShiftDraftInput,
  type ShiftPayload,
} from "@/lib/workRules";
import { hearthTokens } from "@/theme/tokens";
import type { IsoDate, JobRow, WorkShiftRow } from "@/types/contracts";

export type LogShiftModalProps = {
  visible: boolean;
  /** Existing shift when editing; null to log a new shift. */
  shift: WorkShiftRow | null;
  /** Jobs the shift can be attached to (active jobs + the shift's own job). */
  jobs: JobRow[];
  todayIso: IsoDate;
  onClose: () => void;
  onSubmit: (payload: ShiftPayload, shiftId: string | null) => Promise<void>;
  onDelete?: (shift: WorkShiftRow) => Promise<void>;
};

/** Fast Log Shift / Days Worked bottom-sheet modal for the Work screen. */
export function LogShiftModal({
  visible,
  shift,
  jobs,
  todayIso,
  onClose,
  onSubmit,
  onDelete,
}: LogShiftModalProps) {
  const insets = useSafeAreaInsets();
  const defaultJobId = jobs.find((job) => job.is_active)?.id ?? jobs[0]?.id ?? null;

  const [draft, setDraft] = useState<ShiftDraftInput>(() =>
    buildShiftDraft(shift, defaultJobId, todayIso),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildShiftDraft(shift, defaultJobId, todayIso));
    setError(null);
    setSaving(false);
    setDeleting(false);
  }, [visible, shift?.id, defaultJobId, todayIso]);

  const update = <K extends keyof ShiftDraftInput>(key: K, value: ShiftDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const jobOptions = jobs.map((job) => ({
    value: job.id,
    label: job.is_active ? job.name : `${job.name} (archived)`,
  }));

  const handleSubmit = async () => {
    if (saving || deleting) return;
    const validated = validateShiftDraft(draft, jobs);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, shift?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this shift.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!shift || !onDelete || saving || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(shift);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this shift.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const busy = saving || deleting;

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
          accessibilityLabel="Close shift form"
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
              {shift ? "Edit shift" : "Log shift"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close shift form"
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

            {jobOptions.length === 0 ? (
              <View className="rounded-xl border border-border bg-surface-secondary px-3 py-3">
                <Text className="font-inter-medium text-sm text-text-primary">
                  Add a job first
                </Text>
                <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                  Shifts are logged against a job. Close this sheet and add your first job.
                </Text>
              </View>
            ) : (
              <OptionChipGroup
                label="Job"
                options={jobOptions}
                value={draft.jobId}
                onChange={(value) => update("jobId", value)}
                disabled={busy}
              />
            )}

            <QuickTextField
              label="Work date"
              value={draft.workDate}
              onChangeText={(value) => update("workDate", value)}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              required
              editable={!busy}
            />

            <QuickTextField
              label="Hours worked"
              value={draft.hours}
              onChangeText={(value) => update("hours", value)}
              placeholder="e.g. 7.5"
              keyboardType="decimal-pad"
              required
              editable={!busy}
            />

            <QuickTextField
              label="Notes (optional)"
              value={draft.notes}
              onChangeText={(value) => update("notes", value)}
              placeholder="e.g. Closing shift"
              multiline
              editable={!busy}
            />

            {jobOptions.length > 0 ? (
              <QuickSaveButton
                label={shift ? "Save changes" : "Log shift"}
                saving={saving}
                onPress={handleSubmit}
              />
            ) : null}

            {shift && onDelete ? (
              <Pressable
                onPress={() => void handleDelete()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Delete shift"
                className={cn(
                  "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                  busy && "opacity-60",
                )}
              >
                <Text className="font-inter-semibold text-sm text-error">
                  {deleting ? "Deleting…" : "Delete shift"}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

