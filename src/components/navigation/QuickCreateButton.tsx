import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";

import { getActivePlanView } from "@/lib/planViewStore";
import {
  buildQuickCreateParams,
  buildQuickCreateTargetParams,
  shouldOpenQuickCreateMenu,
} from "@/lib/quickCreateRules";
import { useThemeColors } from "@/context/ThemeContext";

/**
 * Center "Quick Create" tab trigger: a centered circular sage + button. On
 * Today it opens the full Quick Create grid (all categories); on other tabs it
 * opens the matching create form directly for the current screen (route +
 * active Plan subview).
 */
export function QuickCreateButton() {
  const pathname = usePathname();
  const colors = useThemeColors();

  const handlePress = () => {
    const planView = getActivePlanView();
    const params = shouldOpenQuickCreateMenu(pathname)
      ? buildQuickCreateParams(pathname, planView)
      : buildQuickCreateTargetParams(pathname, planView);
    router.push({ pathname: "/quick-create", params });
  };

  return (
    <View className="flex-1 items-center justify-center">
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel="Quick create"
        hitSlop={8}
        className="h-14 w-14 items-center justify-center rounded-full bg-primary active:opacity-80"
        style={{
          shadowColor: colors.textPrimary,
          shadowOpacity: 0.18,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        }}
      >
        <Ionicons name="add" size={30} color={colors.surface} />
      </Pressable>
    </View>
  );
}
