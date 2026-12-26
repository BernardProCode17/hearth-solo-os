import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { StatusDot } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { buildJobDetailRows, getJobTypeLabel } from "@/lib/workRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { JobRow as JobRowData } from "@/types/contracts";

export type JobDetailSheetProps = {
  /** Job to show; null hides the sheet. */
  job: JobRowData | null;
  todayIso: string;
  /** This-month net for active jobs. */
  monthNet?: number;
  onClose: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
};

/**
 * Work job detail sheet (v1.5.2): opened by tapping the tight job card. Shows
 * pay type, rate, pay schedule, next payday, address, shift schedule, income
 * tax, and deductions (pure `buildJobDetailRows`), plus Edit and Archive.
 */
export function JobDetailSheet({
  job,
  todayIso,
  monthNet,
  onClose,
  onEdit,
  onToggleActive,
}: JobDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const rows = job ? buildJobDetailRows(job, todayIso) : [];
  const showNet = Boolean(job && job.is_active && monthNet !== undefined);

  return (
    <Modal visible={job !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close job details"
          className="absolute inset-0"
        />
        {job ? (
          <View
            className="max-h-[85%] overflow-hidden rounded-t-3xl bg-surface"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="items-center pt-2.5">
              <View className="h-1.5 w-10 rounded-full bg-border-strong" />
            </View>
            <View className="flex-row items-center px-4 pb-2 pt-3">
              <StatusDot
                tone={job.is_active ? "sage" : "neutral"}
                size={8}
                className="mr-2.5"
              />
              <View className="flex-1 pr-2">
                <Text className="font-inter-bold text-lg text-text-primary" numberOfLines={1}>
                  {job.name}
                </Text>
                <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                  {getJobTypeLabel(job.job_type)}
                  {" \u00b7 "}
                  {job.is_active ? "Active" : "Archived"}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close job details"
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
              >
                <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
              </Pressable>
            </View>

            <ScrollView
              className="px-4"
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
            >
              {showNet && monthNet !== undefined ? (
                <View className="mb-2 flex-row items-center justify-between rounded-xl border border-border bg-surface-secondary px-3 py-2.5">
                  <Text className="font-inter-medium text-xs text-text-secondary">
                    This month net
                  </Text>
                  <Text
                    style={tabularNums}
                    className="font-inter-semibold text-base text-text-primary"
                  >
                    {formatCAD(monthNet)}
                  </Text>
                </View>
              ) : null}

              {rows.map((row, index) => (
                <View
                  key={row.label}
                  className={cn(
                    "flex-row items-start justify-between py-2.5",
                    index > 0 && "border-t border-border",
                  )}
                >
                  <Text className="w-[38%] pr-3 font-inter-medium text-xs text-text-secondary">
                    {row.label}
                  </Text>
                  <Text className="flex-1 text-right font-inter-medium text-sm text-text-primary">
                    {row.value}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View className="mt-3 flex-row gap-2 px-4">
              <Pressable
                onPress={onEdit}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${job.name}`}
                className="flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80"
              >
                <Ionicons name="pencil-outline" size={15} color={keepwellTokens.colors.surface} />
                <Text className="ml-1.5 font-inter-semibold text-sm text-white">Edit job</Text>
              </Pressable>
              <Pressable
                onPress={onToggleActive}
                accessibilityRole="button"
                accessibilityLabel={job.is_active ? `Archive ${job.name}` : `Restore ${job.name}`}
                className="flex-1 flex-row items-center justify-center rounded-xl border border-border bg-surface px-4 py-3 active:opacity-80"
              >
                <Ionicons
                  name={job.is_active ? "archive-outline" : "refresh-outline"}
                  size={15}
                  color={keepwellTokens.colors.textSecondary}
                />
                <Text className="ml-1.5 font-inter-semibold text-sm text-text-secondary">
                  {job.is_active ? "Archive" : "Restore"}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
