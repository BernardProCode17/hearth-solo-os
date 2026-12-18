import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";

import { getActivePlanView } from "@/lib/planViewStore";
import { buildQuickCreateParams } from "@/lib/quickCreateRules";
import { hearthTokens } from "@/theme/tokens";

/**
 * Header "+" trigger for stack screens (Notes / Supplies / Vault) that opens
 * Quick Create with that route's suggested action.
 */
export function QuickCreateHeaderButton() {
  const pathname = usePathname();

  const handlePress = () => {
    const params = buildQuickCreateParams(pathname, getActivePlanView());
    router.push({ pathname: "/quick-create", params });
  };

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
