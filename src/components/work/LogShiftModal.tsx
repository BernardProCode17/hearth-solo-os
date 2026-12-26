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

import {
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { DropdownField, type DropdownOption } from "@/components/settings/DropdownField";
import { CalendarDateField, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  buildShiftDraft,
  formatHours,
  getShiftPaidHours,
  isEarlyLeavePresetValue,
  resolveEarlyLeaveDropdownValue,
  validateShiftDraft,
  type ShiftDraftInput,
  type ShiftPayload,
} from "@/lib/workRules";
import { keepwellTokens } from "@/theme/tokens";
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

const BREAK_PRESET_OPTIONS: { value: string; label: string }[] = [
  { value: "0", label: "None" },
  { value: "15", label: "15 min" },
  { value: "30", label: "30 min" },
  { value: "60", label: "60 min" },
];

/**
 * v1.8.0: early-leave minutes are picked from a dropdown instead of typed —
 * "" = left early with no minute count, "custom" reveals a number field for
 * any other value (e.g. an existing 20-minute shift). Presets live in
 * `workRules.EARLY_LEAVE_MINUTE_PRESETS` (shared with the pure rule checks).
 */
const EARLY_LEAVE_OPTIONS: DropdownOption[] = [
  { value: "", label: "Not specified" },
  { value: "15", label: "15 min" },
  { value: "30", label: "30 min" },
  { value: "45", label: "45 min" },
  { value: "60", label: "1 hour" },
  { value: "90", label: "90 min" },
  { value: "custom", label: "Custom…" },
];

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
  const [customEarly, setCustomEarly] = useState(
    () =>
      !isEarlyLeavePresetValue(
        buildShiftDraft(shift, defaultJobId, todayIso).leftEarlyMinutes,
      ),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const next = buildShiftDraft(shift, defaultJobId, todayIso);
    setDraft(next);
    setCustomEarly(!isEarlyLeavePresetValue(next.leftEarlyMinutes));
    setError(null);
    setSaving(false);
    setDeleting(false);
  }, [visible, shift?.id, defaultJobId, todayIso]);

  const update = <K extends keyof ShiftDraftInput>(key: K, value: ShiftDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const earlyDropdownValue = customEarly
    ? "custom"
    : resolveEarlyLeaveDropdownValue(draft.leftEarlyMinutes);

  const handleEarlyMinutesChange = (next: string) => {
    if (next === "custom") {
      setCustomEarly(true);
      return;
    }
    setCustomEarly(false);
    update("leftEarlyMinutes", next);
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

  const paidPreview = (() => {
    const hours = Number(draft.hours.trim().replace(",", "."));
    const breakMinutes = Number(draft.breakMinutes.trim() || "0");
    const earlyMinutes = draft.leftEarly ? Number(draft.leftEarlyMinutes.trim() || "0") : 0;
    if (!Number.isFinite(hours) || hours <= 0) return null;
    if (!Number.isFinite(breakMinutes) || breakMinutes < 0) return null;
    if (!Number.isFinite(earlyMinutes) || earlyMinutes < 0) return null;
    return getShiftPaidHours({
      hours_worked: hours,
      break_minutes: breakMinutes,
      left_early: draft.leftEarly,
      left_early_minutes: earlyMinutes,
    });
  })();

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

            <CalendarDateField
              label="Work date"
              value={draft.workDate}
              onChange={(iso) => update("workDate", iso)}
              placeholder="Pick the work date"
              required
              disabled={busy}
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

            <OptionChipGroup
              label="Break (unpaid)"
              options={BREAK_PRESET_OPTIONS}
              value={draft.breakMinutes}
              onChange={(value) => update("breakMinutes", value)}
              disabled={busy}
            />

            <QuickTextField
              label="Break minutes (custom)"
              value={draft.breakMinutes}
              onChangeText={(value) => update("breakMinutes", value)}
              placeholder="0"
              keyboardType="number-pad"
              editable={!busy}
            />

            <QuickToggleRow
              label="Left early"
              description="Unpaid early-leave minutes are deducted from this shift's paid hours."
              value={draft.leftEarly}
              onChange={(value) => update("leftEarly", value)}
              disabled={busy}
            />

            {draft.leftEarly ? (
              <>
                <DropdownField
                  label="Left early (minutes)"
                  value={earlyDropdownValue}
                  options={EARLY_LEAVE_OPTIONS}
                  onChange={handleEarlyMinutesChange}
                  disabled={busy}
                  presentation="inline"
                />
                {customEarly ? (
                  <QuickTextField
                    label="Custom minutes"
                    value={draft.leftEarlyMinutes}
                    onChangeText={(value) => update("leftEarlyMinutes", value)}
                    placeholder="e.g. 20"
                    keyboardType="number-pad"
                    editable={!busy}
                  />
                ) : null}
              </>
            ) : null}

            {paidPreview !== null ? (
              <Text className="mt-2 font-inter-medium text-xs text-text-secondary">
                Paid hours: {formatHours(paidPreview)}
                {paidPreview < Number(draft.hours.trim().replace(",", "."))
                  ? " (breaks / early leave deducted)"
                  : ""}
              </Text>
            ) : null}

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

