import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/context/ThemeContext";

export type ContextButtonProps = {
  /** Opens the screen's own create / edit modal directly (no chooser sheet). */
  onPress: () => void;
  /** e.g. "Add vehicle", "New supply", "Quick create". */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Gap above the safe-area inset (default 16). */
  bottomOffset?: number;
};

/**
 * The Context Button (v1.8.0): floating bottom-center sage `+` on root-Stack
 * screens that have no tab bar. Same circle, icon, and shadow as the centered
 * tab-bar FAB, but each screen wires `onPress` to its own create modal (or a
 * single modal with a top segmented toggle). Screens keep extra bottom scroll
 * padding (112) so content stays clear of it.
 */
export function ContextButton({
  onPress,
  accessibilityLabel = "Quick create",
  accessibilityHint = "Opens the create form for this screen",
  bottomOffset = 16,
}: ContextButtonProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center"
      style={{ bottom: insets.bottom + bottomOffset }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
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
