import { Pressable, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";

import { getActivePlanView } from "@/lib/planViewStore";
import { buildQuickCreateTargetParams } from "@/lib/quickCreateRules";
import { hearthTokens } from "@/theme/tokens";

export type QuickCreateHeaderButtonProps = {
  /** When set, renders a labelled `+ {label}` pill (e.g. Notes "+ New"). */
  label?: string;
};

/**
 * Header trigger for stack screens (Notes / Supplies / Vault) that opens the
 * matching create form directly (no intermediate action list).
 */
export function QuickCreateHeaderButton({ label }: QuickCreateHeaderButtonProps = {}) {
  const pathname = usePathname();

  const handlePress = () => {
    const params = buildQuickCreateTargetParams(pathname, getActivePlanView());
    router.push({ pathname: "/quick-create", params });
  };

  if (label) {
    return (
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={`New ${label.toLowerCase()}`}
        hitSlop={8}
        className="flex-row items-center rounded-full bg-primary-soft px-3 py-1.5 active:opacity-80"
      >
        <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
        <Text className="ml-0.5 font-inter-semibold text-sm text-primary">{label}</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel="Quick create"
      hitSlop={8}
      className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft active:opacity-80"
    >
      <Ionicons name="add" size={20} color={hearthTokens.colors.primary} />
    </Pressable>
  );
}
