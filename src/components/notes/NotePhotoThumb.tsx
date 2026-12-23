import { Pressable, Text, View } from "react-native";

import { PrivateImage } from "@/components/ui";

export type NotePhotoThumbProps = {
  /** Private `vault` Storage object path (`<uid>/notes/...`). */
  photoPath: string;
  size?: number;
  onPress?: () => void;
  /** Small × overlay to remove the photo (editor only). */
  onRemove?: () => void;
  accessibilityLabel?: string;
};

/**
 * Signed-URL thumbnail for a private note photo (v1.6.1, migration 018):
 * mirrors `MaintenancePhotoThumb` — resolves through the shared in-memory
 * signed-URL cache, renders with `expo-image` through `PrivateImage`, never
 * uses public URLs. `onPress` is handed to `PrivateImage` (single pressable per
 * tile; Retry alone on error) so buttons are never nested.
 */
export function NotePhotoThumb({
  photoPath,
  size = 56,
  onPress,
  onRemove,
  accessibilityLabel = "Note photo",
}: NotePhotoThumbProps) {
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
