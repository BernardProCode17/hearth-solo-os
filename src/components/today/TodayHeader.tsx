import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type TodayHeaderProps = {
  /** Subtle uppercase date micro-label, e.g. "FRIDAY, DECEMBER 20". */
  dateMicroLabel: string;
  /** Time-of-day greeting, e.g. "Good evening, Alex". */
  greeting: string;
  /** Two-character initials for the avatar button. */
  initials: string;
  onPressAvatar: () => void;
};

/**
 * Today dashboard header (v1.5 UI): uppercase date micro-label, time-of-day
 * greeting, and a compact circular initials avatar that opens Profile.
 */
export function TodayHeader({ dateMicroLabel, greeting, initials, onPressAvatar }: TodayHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View className="bg-surface px-4 pb-3" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text
            className="font-inter-medium text-[11px] uppercase text-text-secondary"
            style={{ letterSpacing: 0.8 }}
            numberOfLines={1}
          >
            {dateMicroLabel}
          </Text>
          <Text className="mt-1 font-inter-bold text-2xl text-text-primary" numberOfLines={1}>
            {greeting}
          </Text>
        </View>
        <Pressable
          onPress={onPressAvatar}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          hitSlop={8}
          className="h-10 w-10 items-center justify-center rounded-full border border-border bg-primary-soft active:opacity-80"
        >
          <Text className="font-inter-bold text-sm text-primary">{initials}</Text>
        </Pressable>
      </View>
    </View>
  );
}
