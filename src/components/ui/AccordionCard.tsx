import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Animated, Easing, LayoutAnimation, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export type AccordionCardProps = {
  title: string;
  /** Optional short helper line under the title (keep it brief). */
  subtitle?: string;
  /** Optional leading icon in a soft sage tile. */
  icon?: IoniconName;
  /** Expanded on first render when uncontrolled (default false). */
  defaultExpanded?: boolean;
  /** Controlled expanded state (optional). */
  expanded?: boolean;
  onToggle?: (next: boolean) => void;
  /** Right-side slot before the chevron (e.g. a saving spinner or count). */
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  accessibilityLabel?: string;
};

/**
 * Collapsible card section (v1.5.1): a white Linen + Sage card whose header is
 * an accessible accordion button - tap to expand/collapse, with a rotating
 * chevron and a smooth (best-effort) layout animation. Used to wrap every
 * subsection on Settings and Profile so key controls stay easy to find without
 * endless scrolling.
 */
export function AccordionCard({
  title,
  subtitle,
  icon,
  defaultExpanded = false,
  expanded,
  onToggle,
  right,
  children,
  className,
  accessibilityLabel,
}: AccordionCardProps) {
  const colors = useThemeColors();
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const isExpanded = expanded ?? internalExpanded;
  const rotation = useRef(new Animated.Value(isExpanded ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(rotation, {
      toValue: isExpanded ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [isExpanded, rotation]);

  const toggle = () => {
    const next = !isExpanded;
    try {
      // Best-effort smooth height change; unsupported platforms simply snap.
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch {
      // ignore
    }
    if (expanded === undefined) setInternalExpanded(next);
    onToggle?.(next);
  };

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <View className={cn("mt-4 rounded-2xl border border-border bg-surface", className)}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityHint={isExpanded ? "Double tap to collapse this section" : "Double tap to expand this section"}
        accessibilityState={{ expanded: isExpanded }}
        className="flex-row items-center px-4 py-3.5 active:opacity-80"
      >
        {icon ? (
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
            <Ionicons name={icon} size={18} color={colors.primary} />
          </View>
        ) : null}
        <View className="flex-1 pr-2">
          <Text className="font-inter-semibold text-base text-text-primary">{title}</Text>
          {subtitle ? (
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">{subtitle}</Text>
          ) : null}
        </View>
        {right ? <View className="mr-2">{right}</View> : null}
        <Animated.View style={{ transform: [{ rotate }] }}>
          <View className="h-8 w-8 items-center justify-center rounded-full bg-surface-secondary">
            <Ionicons
              name="chevron-down"
              size={16}
              color={colors.textSecondary}
            />
          </View>
        </Animated.View>
      </Pressable>
      {isExpanded ? (
        <View className="border-t border-border px-4 pb-4 pt-1">{children}</View>
      ) : null}
    </View>
  );
}
