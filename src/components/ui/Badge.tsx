import { Text, View } from "react-native";

import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "error";

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  className?: string;
};

const toneContainerClassName: Record<BadgeTone, string> = {
  neutral: "border-border bg-surface-secondary",
  primary: "border-transparent bg-primary-soft",
  success: "border-transparent bg-success-soft",
  warning: "border-transparent bg-warning-soft",
  error: "border-transparent bg-error-soft",
};

const toneTextClassName: Record<BadgeTone, string> = {
  neutral: "text-text-secondary",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  error: "text-error",
};

/** Small status pill (e.g. "Paid", "Soon") used across Keepwell OS screens. */
export function Badge({ label, tone = "neutral", className }: BadgeProps) {
  return (
    <View
      className={cn(
        "self-start rounded-full border px-2 py-0.5",
        toneContainerClassName[tone],
        className
      )}
    >
      <Text className={cn("font-inter-semibold text-xs", toneTextClassName[tone])}>{label}</Text>
    </View>
  );
}
