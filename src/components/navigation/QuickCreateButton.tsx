import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";

import { getActivePlanView } from "@/lib/planViewStore";
import { buildQuickCreateTargetParams } from "@/lib/quickCreateRules";

/**
 * Center "Quick Create" tab trigger: a big blue + that opens the matching
 * create form directly for the current screen (route + active Plan subview).
 */
export function QuickCreateButton() {
  const pathname = usePathname();

  const handlePress = () => {
    const params = buildQuickCreateTargetParams(pathname, getActivePlanView());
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
      >
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}
