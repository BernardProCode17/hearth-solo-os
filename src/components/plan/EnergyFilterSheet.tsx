import { Modal, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EnergyFilterBar } from "@/components/tasks/EnergyFilterBar";
import type { EnergyFilter } from "@/lib/taskRules";
import { keepwellTokens } from "@/theme/tokens";

export type EnergyFilterSheetProps = {
  visible: boolean;
  value: EnergyFilter;
  onChange: (value: EnergyFilter) => void;
  onClose: () => void;
};

const FILTER_LABELS: Record<EnergyFilter, string> = {
  all: "All energy levels",
  low: "Low energy only",
  medium: "Medium energy only",
  high: "High energy only",
};

/**
 * Plan energy filter bottom sheet (v1.5 UI 2): keeps the Low/Medium/High pills
 * out of the main scroll so Plan only shows one compact filter control.
 */
export function EnergyFilterSheet({ visible, value, onChange, onClose }: EnergyFilterSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close energy filter"
          className="absolute inset-0"
        />
        <View
          className="overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">
              Filter by energy
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close energy filter"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
            </Pressable>
          </View>

          <View className="px-4">
            <Text className="font-inter-regular text-xs text-text-secondary">
              Showing: {FILTER_LABELS[value]}
            </Text>
            <View className="mt-3">
              <EnergyFilterBar value={value} onChange={onChange} />
            </View>
            <View className="mt-4 flex-row gap-2">
              {value !== "all" ? (
                <Pressable
                  onPress={() => onChange("all")}
                  accessibilityRole="button"
                  accessibilityLabel="Show all energy levels"
                  className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 py-3 active:opacity-80"
                >
                  <Text className="font-inter-semibold text-sm text-text-primary">Show all</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Done filtering"
                className="flex-1 items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80"
              >
                <Text className="font-inter-semibold text-sm text-white">Done</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
