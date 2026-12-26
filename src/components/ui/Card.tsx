import type { ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { cn } from "@/lib/cn";

export type CardProps = {
  children: ReactNode;
  className?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const baseClassName = "rounded-2xl border border-border bg-surface p-4";

/** Keepwell OS surface card: flat white panel with a subtle border (no shadows). */
export function Card({ children, className, onPress, accessibilityLabel, style }: CardProps) {
  const classes = cn(baseClassName, className);

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        className={cn(classes, "active:opacity-80")}
        style={style}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View className={classes} style={style}>
      {children}
    </View>
  );
}
