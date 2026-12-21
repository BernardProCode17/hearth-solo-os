import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";

import { getCachedVaultSignedUrl } from "@/lib/signedUrlCache";
import { hearthTokens } from "@/theme/tokens";

export type ConditionPhotoThumbProps = {
  /** Private `vault` Storage object path from `condition_logs.photo_path`. */
  photoPath: string;
  size?: number;
};

/** Resolves a short-lived signed URL for a private condition photo and renders it. */
export function ConditionPhotoThumb({ photoPath, size = 88 }: ConditionPhotoThumbProps) {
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

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-secondary"
      style={{ width: size, height: size }}
    >
      {url ? (
        <Image
          source={{ uri: url }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessibilityLabel="Room condition photo"
          onError={() => setFailed(true)}
        />
      ) : failed ? (
        <Text className="px-2 text-center font-inter-regular text-[10px] text-text-secondary">
          Photo unavailable
        </Text>
      ) : (
        <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
      )}
    </View>
  );
}
