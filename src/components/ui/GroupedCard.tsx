import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { cn } from "@/lib/cn";

export type GroupedCardProps = {
  children: ReactNode;
  className?: string;
  /** Optional section title rendered above the rows. */
  title?: string;
  subtitle?: string;
  /** Optional right-hand slot beside the title (e.g. a count). */
  right?: ReactNode;
};

/**
 * Grouped list container (v1.5 UI): one crisp white card with a single hairline
 * border; rows inside use `ListRow` (hairline dividers between rows) instead of
 * individual bordered cards per row.
 */
export function GroupedCard({ children, className, title, subtitle, right }: GroupedCardProps) {
  return (
    <View className={cn("overflow-hidden rounded-2xl border border-border bg-surface", className)}>
      {title ? (
        <View className="flex-row items-center justify-between px-4 pb-1 pt-3.5">
          <View className="flex-1">
            <Text className="font-inter-semibold text-sm text-text-primary">{title}</Text>
            {subtitle ? (
              <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                {subtitle}
              </Text>
            ) : null}
          </View>
          {right ? <View className="ml-2">{right}</View> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}
