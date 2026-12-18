import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

/**
 * Center "Quick Create" tab trigger: a big blue + that opens the /quick-create
 * modal/sheet instead of activating the create tab route. Real actions land in [C7].
 */
export function QuickCreateButton() {
  return (
    <View className="flex-1 items-center justify-center">
      <Pressable
        onPress={() => router.push("/quick-create")}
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
