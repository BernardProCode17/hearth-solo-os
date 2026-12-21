import { View } from "react-native";

import { hearthTokens } from "@/theme/tokens";

export type HearthMarkProps = {
  /** Overall square size in px (default 56). */
  size?: number;
  tone?: "sage" | "surface";
};

/**
 * Geometric Hearth "H" mark (v1.5 UI): two rounded vertical bars joined by a
 * crossbar. Used by the sign-in screen and the branded splash.
 */
export function HearthMark({ size = 56, tone = "sage" }: HearthMarkProps) {
  const color = tone === "sage" ? hearthTokens.colors.sage : hearthTokens.colors.surface;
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
