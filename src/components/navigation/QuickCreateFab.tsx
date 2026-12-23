import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getActivePlanView } from "@/lib/planViewStore";
import { buildQuickCreateTargetParams } from "@/lib/quickCreateRules";
import { hearthTokens } from "@/theme/tokens";

export type QuickCreateFabProps = {
  /** Gap above the safe-area inset (default 16). */
  bottomOffset?: number;
};

/**
 * Floating bottom-center Quick Create button (v1.7.1) for root-Stack screens
 * that have no tab bar (Supplies, Maintenance, Lease & Condition Log, Notes).
 * Mirrors the centered tab-bar FAB: same sage circle, `+` icon, and shadow.
 * Each screen keeps extra bottom scroll padding so content stays clear of it.
 */
export function QuickCreateFab({ bottomOffset = 16 }: QuickCreateFabProps = {}) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const handlePress = () => {
    const params = buildQuickCreateTargetParams(pathname, getActivePlanView());
    router.push({ pathname: "/quick-create", params });
  };

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center"
      style={{ bottom: insets.bottom + bottomOffset }}
    >
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel="Quick create"
        accessibilityHint="Opens Quick Create for this screen"
        hitSlop={8}
        className="h-14 w-14 items-center justify-center rounded-full bg-primary active:opacity-80"
        style={{
          shadowColor: hearthTokens.colors.textPrimary,
          shadowOpacity: 0.18,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        }}
      >
        <Ionicons name="add" size={30} color={hearthTokens.colors.surface} />
      </Pressable>
    </View>
  );
}
