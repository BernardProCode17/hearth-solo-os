import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { PrivateImage } from "@/components/ui";
import { keepwellTokens } from "@/theme/tokens";

export type IdPhotoThumbProps = {
  /** Private `vault` Storage object path (`<userId>/...`) - never a public URL. */
  filePath: string;
  /** "front" / "back" caption used for accessibility. */
  sideLabel: string;
  width: number | "full";
  height: number;
  /**
   * Optional press (expand the scan). Passed to `PrivateImage` so the tile is
   * the single pressable while loaded and only Retry is pressable on error —
   * the parent must not wrap this thumb in another Pressable (v1.5.3).
   */
  onPress?: () => void;
  /** Accessibility label for the pressable (defaults to `ID <side> scan`). */
  pressLabel?: string;
};

function isPdfPath(path: string): boolean {
  return path.trim().toLowerCase().endsWith(".pdf");
}

/**
 * Private ID scan preview (v1.4, v1.5.2 retry state, v1.5.3 reason + single
 * pressable): resolves a short-lived signed URL through the shared cache and
 * renders with `expo-image` via `PrivateImage` - a failed link or decode shows
 * a clear Retry pill (plus the short reason) instead of a blank box. PDF paths
 * render a private-PDF chip instead of an image.
 */
export function IdPhotoThumb({
  filePath,
  sideLabel,
  width,
  height,
  onPress,
  pressLabel,
}: IdPhotoThumbProps) {
  const sizeStyle = { width: width === "full" ? ("100%" as const) : width, height };

  if (isPdfPath(filePath)) {
    const chip = (
      <>
        <Ionicons name="document-lock-outline" size={18} color={keepwellTokens.colors.primary} />
        <Text className="ml-1.5 font-inter-semibold text-xs text-text-secondary">
          Private PDF
        </Text>
      </>
    );
    if (onPress) {
      return (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={pressLabel ?? `ID ${sideLabel} scan`}
          className="flex-row items-center justify-center rounded-xl border border-border bg-surface-secondary px-3 active:opacity-80"
          style={sizeStyle}
        >
          {chip}
        </Pressable>
      );
    }
    return (
      <View
        className="flex-row items-center justify-center rounded-xl border border-border bg-surface-secondary px-3"
        style={sizeStyle}
      >
        {chip}
      </View>
    );
  }

  return (
    <PrivateImage
      storagePath={filePath}
      accessibilityLabel={`ID ${sideLabel} scan`}
      style={sizeStyle}
      compact={width !== "full"}
      onPress={onPress}
      pressAccessibilityLabel={pressLabel}
    />
  );
}
