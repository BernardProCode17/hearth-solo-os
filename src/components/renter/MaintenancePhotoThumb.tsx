import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";

import { getCachedVaultSignedUrl } from "@/lib/signedUrlCache";
import { hearthTokens } from "@/theme/tokens";

export type MaintenancePhotoThumbProps = {
  /** Private `vault` Storage object path (`<uid>/maintenance/...`). */
  photoPath: string;
  size?: number;
  onPress?: () => void;
  /** Small × overlay to remove the photo (form modal only). */
  onRemove?: () => void;
  accessibilityLabel?: string;
};

/**
 * Signed-URL thumbnail for a private maintenance photo (v1.5 UI 3). Resolves
 * through the shared in-memory signed-URL cache; never uses public URLs.
 */
export function MaintenancePhotoThumb({
  photoPath,
  size = 72,
  onPress,
  onRemove,
  accessibilityLabel = "Maintenance photo",
}: MaintenancePhotoThumbProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setUrl(null);
    setFailed(false);
    getCachedVaultSignedUrl(photoPath, 300)
      .then((signed) => {
        if (active) setUrl(signed);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [photoPath]);

  const body = (
    <View
      className="items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-secondary"
      style={{ width: size, height: size }}
    >
      {url ? (
        <Image
          source={{ uri: url }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessibilityLabel={accessibilityLabel}
          onError={() => setFailed(true)}
        />
      ) : failed ? (
        <Text className="px-1 text-center font-inter-regular text-[9px] text-text-secondary">
          Unavailable
        </Text>
      ) : (
        <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
      )}
    </View>
  );

  return (
    <View style={{ width: size, height: size }}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          className="active:opacity-80"
        >
          {body}
        </Pressable>
      ) : (
        body
      )}
      {onRemove ? (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel="Remove photo"
          hitSlop={8}
          className="h-6 w-6 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
          style={{ position: "absolute", right: -6, top: -6 }}
        >
          <Text className="font-inter-bold text-xs text-error">×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
