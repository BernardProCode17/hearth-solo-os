import { View } from "react-native";

import { keepwellTokens } from "@/theme/tokens";

export type KeepwellMarkProps = {
  /** Overall square size in px (default 56). */
  size?: number;
  tone?: "sage" | "surface";
};

/**
 * Geometric Keepwell OS mark (v1.5 UI, carried over from Hearth): two rounded vertical bars joined by a
 * crossbar. Used by the sign-in screen and the branded splash.
 */
export function KeepwellMark({ size = 56, tone = "sage" }: KeepwellMarkProps) {
  const color = tone === "sage" ? keepwellTokens.colors.sage : keepwellTokens.colors.surface;
  const bar = Math.max(4, Math.round(size * 0.2));

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: bar,
          height: size,
          borderRadius: bar / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          width: bar,
          height: size,
          borderRadius: bar / 2,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: bar * 0.5,
          right: bar * 0.5,
          top: (size - bar) / 2,
          height: bar,
          borderRadius: bar / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
