import { View } from "react-native";

import { cn } from "@/lib/cn";

export type StatusDotTone = "sage" | "amber" | "danger" | "neutral";

export type StatusDotProps = {
  tone?: StatusDotTone;
  /** Diameter in px (default 8). */
  size?: number;
  className?: string;
};

const TONE_CLASS: Record<StatusDotTone, string> = {
  sage: "bg-success",
  amber: "bg-warning",
  danger: "bg-error",
  neutral: "bg-border-strong",
};

/**
 * Compact subtle status dot (v1.5 UI): replaces loud colored pill badges for
 * inline status cues. Pair with short muted text.
 */
export function StatusDot({ tone = "neutral", size = 8, className }: StatusDotProps) {
  return (
    <View
      className={cn("rounded-full", TONE_CLASS[tone], className)}
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
