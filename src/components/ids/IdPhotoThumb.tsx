import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { PrivateImage } from "@/components/ui";
import { hearthTokens } from "@/theme/tokens";

export type IdPhotoThumbProps = {
  /** Private `vault` Storage object path (`<userId>/...`) - never a public URL. */
  filePath: string;
  /** "front" / "back" caption used for accessibility. */
  sideLabel: string;
  width: number | "full";
  height: number;
};

function isPdfPath(path: string): boolean {
  return path.trim().toLowerCase().endsWith(".pdf");
}

/**
 * Private ID scan preview (v1.4, v1.5.2 retry state): resolves a short-lived
 * signed URL through the shared cache and renders with `expo-image` via
 * `PrivateImage` - a failed link or decode shows a clear Retry pill instead of
 * a blank box. PDF paths render a private-PDF chip instead of an image.
 */
export function IdPhotoThumb({ filePath, sideLabel, width, height }: IdPhotoThumbProps) {
  const sizeStyle = { width: width === "full" ? ("100%" as const) : width, height };

  if (isPdfPath(filePath)) {
    return (
      <View
        className="flex-row items-center justify-center rounded-xl border border-border bg-surface-secondary px-3"
        style={sizeStyle}
      >
        <Ionicons name="document-lock-outline" size={18} color={hearthTokens.colors.primary} />
        <Text className="ml-1.5 font-inter-semibold text-xs text-text-secondary">
          Private PDF
        </Text>
      </View>
    );
  }

  return (
    <PrivateImage
      storagePath={filePath}
      accessibilityLabel={`ID ${sideLabel} scan`}
      style={sizeStyle}
      compact={width !== "full"}
    />
  );
}
