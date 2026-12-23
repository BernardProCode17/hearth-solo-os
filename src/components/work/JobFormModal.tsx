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
import { CalendarDateField, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  buildJobDraft,
  formatIncomeTaxEstimateHint,
  formatPercentValue,
  getDefaultIncomeTaxPct,
  getPayRateLabel,
  JOB_TYPE_OPTIONS,
  PAY_FREQUENCY_OPTIONS,
  PAY_TYPE_OPTIONS,
  validateJobDraft,
  type JobDraftInput,
  type JobPayload,
} from "@/lib/workRules";
import { hearthTokens } from "@/theme/tokens";
import type { JobRow } from "@/types/contracts";

export type JobFormModalProps = {
  visible: boolean;
  /** Existing job when editing; null to add a new job. */
  job: JobRow | null;
  /** Profile province/territory used to prefill the income tax estimate. */
  regionCode: string | null | undefined;
  onClose: () => void;
  onSubmit: (payload: JobPayload, jobId: string | null) => Promise<void>;
};

/** Add / Edit job bottom-sheet modal for the Work screen. */
export function JobFormModal({
  visible,
  job,
  regionCode,
  onClose,
  onSubmit,
}: JobFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<JobDraftInput>(() => buildJobDraft(job, regionCode));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildJobDraft(job, regionCode));
    setError(null);
    setSaving(false);
  }, [visible, job?.id, job?.updated_at, regionCode]);

  const update = <K extends keyof JobDraftInput>(key: K, value: JobDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const estimatePct = getDefaultIncomeTaxPct(regionCode);
  const estimateInputValue = formatPercentValue(estimatePct);

  const handleSubmit = async () => {
    if (saving) return;
    const validated = validateJobDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, job?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this job.",
      );
    } finally {
      setSaving(false);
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
          accessibilityLabel="Close job form"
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
              {job ? "Edit job" : "Add job"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close job form"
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
              label="Job name"
              value={draft.name}
              onChangeText={(value) => update("name", value)}
              placeholder="e.g. Café shift"
              required
              editable={!saving}
            />

            <OptionChipGroup
              label="Job type"
              options={JOB_TYPE_OPTIONS}
              value={draft.jobType}
              onChange={(value) => update("jobType", value)}
              disabled={saving}
            />

            <QuickTextField
              label="Location (optional)"
              value={draft.location}
              onChangeText={(value) => update("location", value)}
              placeholder="e.g. Downtown Vancouver"
              editable={!saving}
            />

            <QuickTextField
              label="Schedule notes (optional)"
              value={draft.scheduleNotes}
              onChangeText={(value) => update("scheduleNotes", value)}
              placeholder="e.g. Mon–Fri, 9–5"
              editable={!saving}
            />

            <OptionChipGroup
              label="Pay type"
              options={PAY_TYPE_OPTIONS}
              value={draft.payType}
              onChange={(value) => update("payType", value)}
              disabled={saving}
            />

            <QuickTextField
              label={getPayRateLabel(draft.payType)}
              value={draft.payRate}
              onChangeText={(value) => update("payRate", value)}
              placeholder={draft.payType === "salary" ? "e.g. 54000" : "e.g. 22.00"}
              keyboardType="decimal-pad"
              required
              editable={!saving}
            />

            <OptionChipGroup
              label="Pay frequency"
              options={PAY_FREQUENCY_OPTIONS}
              value={draft.payFrequency}
              onChange={(value) => update("payFrequency", value)}
              disabled={saving}
            />

            <CalendarDateField
              label="Next payday (optional)"
              value={draft.nextPayday}
              onChange={(iso) => update("nextPayday", iso)}
              placeholder="Pick your next payday"
              disabled={saving}
              helperText="Hearth advances this date by your pay frequency to show your next payday."
            />

            <CalendarDateField
              label="Next scheduled / reminder date (optional)"
              value={draft.scheduleDate}
              onChange={(iso) => update("scheduleDate", iso)}
              placeholder="Pick a schedule or reminder date"
              disabled={saving}
              helperText="Shown on the job card, e.g. your next shift or a reminder to log hours."
            />

            <Text className="mt-5 font-inter-semibold text-base text-text-primary">
              Taxes &amp; deductions
            </Text>
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Estimates only — edit any value to match your pay stubs. CPP/EI/union/benefits go
              in the deduction fields.
            </Text>

            <QuickTextField
              label="Income tax %"
              value={draft.incomeTaxPct}
              onChangeText={(value) => update("incomeTaxPct", value)}
              placeholder="e.g. 20.1"
              keyboardType="decimal-pad"
              editable={!saving}
            />
            <View className="mt-1 flex-row items-center justify-between">
              <Text className="flex-1 pr-2 font-inter-regular text-xs text-text-secondary">
                {formatIncomeTaxEstimateHint(regionCode)}
              </Text>
              <Pressable
                onPress={() => update("incomeTaxPct", estimateInputValue)}
                disabled={saving || draft.incomeTaxPct === estimateInputValue}
                accessibilityRole="button"
                accessibilityLabel={`Use income tax estimate of ${estimateInputValue} percent`}
                className={cn(
                  "rounded-full border border-primary bg-surface px-3 py-1 active:opacity-80",
                  (saving || draft.incomeTaxPct === estimateInputValue) && "opacity-50",
                )}
              >
                <Text className="font-inter-semibold text-xs text-primary">
                  Use {estimateInputValue}%
                </Text>
              </Pressable>
            </View>

            <QuickTextField
              label="Deductions % (CPP / EI / union / benefits)"
              value={draft.deductionsPct}
              onChangeText={(value) => update("deductionsPct", value)}
              placeholder="e.g. 7.5"
              keyboardType="decimal-pad"
              editable={!saving}
            />

            <QuickTextField
              label="Fixed deductions $ per month (optional)"
              value={draft.deductionsFixed}
              onChangeText={(value) => update("deductionsFixed", value)}
              placeholder="e.g. 45.00"
              keyboardType="decimal-pad"
              editable={!saving}
            />

            <QuickToggleRow
              label="Active job"
              description="Archived jobs keep their shift history but stop counting toward estimated income."
              value={draft.isActive}
              onChange={(value) => update("isActive", value)}
              disabled={saving}
            />

            <QuickSaveButton
              label={job ? "Save changes" : "Add job"}
              saving={saving}
              onPress={handleSubmit}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

