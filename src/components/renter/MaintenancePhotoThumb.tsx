import { Pressable, Text, View } from "react-native";

import { PrivateImage } from "@/components/ui";

export type MaintenancePhotoThumbProps = {
  /** Private `vault` Storage object path (`<uid>/maintenance/...`). */
  photoPath: string;
  size?: number;
  onPress?: () => void;
  /** Small x overlay to remove the photo (form modal only). */
  onRemove?: () => void;
  accessibilityLabel?: string;
};

/**
 * Signed-URL thumbnail for a private maintenance photo (v1.5 UI 3, v1.5.2
 * retry state, v1.5.3 single pressable): resolves through the shared in-memory
 * signed-URL cache, renders with `expo-image` through `PrivateImage`, and never
 * uses public URLs. `onPress` is handed to `PrivateImage` (the tile is the only
 * pressable while loaded; Retry is the only pressable on error) so a Retry
 * button is never nested inside another Pressable.
 */
export function MaintenancePhotoThumb({
  photoPath,
  size = 72,
  onPress,
  onRemove,
  accessibilityLabel = "Maintenance photo",
}: MaintenancePhotoThumbProps) {
  return (
    <View style={{ width: size, height: size }}>
      <PrivateImage
        storagePath={photoPath}
        accessibilityLabel={accessibilityLabel}
        style={{ width: size, height: size }}
        compact
        onPress={onPress}
        pressAccessibilityLabel={accessibilityLabel}
      />
      {onRemove ? (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel="Remove photo"
          hitSlop={8}
          className="h-6 w-6 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
          style={{ position: "absolute", right: -6, top: -6 }}
        >
          <Text className="font-inter-bold text-xs text-error">{"\u00d7"}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
