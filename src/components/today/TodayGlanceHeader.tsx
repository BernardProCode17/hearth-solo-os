import { Text, View } from "react-native";

import { cn } from "@/lib/cn";
import type { TodayGlanceItem, TodayGlanceTone } from "@/lib/todayRules";

const TONE_CONTAINER: Record<TodayGlanceTone, string> = {
  neutral: "border-border bg-surface",
  primary: "border-transparent bg-primary-soft",
  success: "border-transparent bg-[#DCFCE7]",
  warning: "border-transparent bg-[#FEF3C7]",
  error: "border-transparent bg-[#FEE2E2]",
};

const TONE_TEXT: Record<TodayGlanceTone, string> = {
  neutral: "text-text-secondary",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
};

export type TodayGlanceHeaderProps = {
  greeting: string;
  dateLabel: string;
  items: TodayGlanceItem[];
};

/** Today glance: time-of-day greeting, date, and compact open-item chips. */
export function TodayGlanceHeader({ greeting, dateLabel, items }: TodayGlanceHeaderProps) {
  return (
    <View>
      <Text className="font-inter-bold text-2xl text-text-primary">{greeting}</Text>
      <Text className="mt-0.5 font-inter-medium text-sm text-text-secondary">{dateLabel}</Text>
      <View className="mt-3 flex-row flex-wrap gap-2">
        {items.map((item) => (
          <View
            key={item.key}
            className={cn("rounded-full border px-2.5 py-1", TONE_CONTAINER[item.tone])}
          >
            <Text className={cn("font-inter-semibold text-xs", TONE_TEXT[item.tone])}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
