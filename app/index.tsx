import { View, Text } from "react-native";
import { formatCAD } from "@/lib/formatCAD";
import { hearthTokens } from "@/theme/tokens";

/**
 * Temporary [C0] smoke-test screen so Expo Router boots.
 * Real tab screens arrive in [C2] (Nav Shell & Design System).
 */
export default function Index() {
  return (
    <View className="flex-1 items-center justify-center bg-surface">
      <Text
        className="text-2xl font-semibold"
        style={{ color: hearthTokens.colors.textPrimary }}
      >
        Hearth — Solo OS
      </Text>
      <Text className="mt-2 text-base" style={{ color: hearthTokens.colors.textSecondary }}>
        Tokens + Inter loaded. CAD check: {formatCAD(1234.5)}
      </Text>
    </View>
  );
}

