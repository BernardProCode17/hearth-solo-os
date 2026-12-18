import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";

import { getAvatarSignedUrl } from "@/lib/profile";
import { getProfileInitials, isExternalAvatarUrl } from "@/lib/profileRules";
import { hearthTokens } from "@/theme/tokens";

export type ProfileAvatarProps = {
  /** Storage object path from `profiles.avatar_url` (or a legacy http URL). */
  avatarPath?: string | null;
  /** Local picked-image URI shown before upload. */
  previewUri?: string | null;
  name?: string | null;
  email?: string | null;
  size?: number;
};

/** Circular avatar that resolves private Storage paths to signed URLs. */
export function ProfileAvatar({
  avatarPath,
  previewUri,
  name,
  email,
  size = 44,
}: ProfileAvatarProps) {
  const [resolvedUri, setResolvedUri] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const path = avatarPath?.trim() ?? "";
    if (path.length === 0) {
      setResolvedUri(null);
      return () => {
        active = false;
      };
    }
    if (isExternalAvatarUrl(path)) {
      setResolvedUri(path);
      return () => {
        active = false;
      };
    }

    getAvatarSignedUrl(path)
      .then((url) => {
        if (active) setResolvedUri(url);
      })
      .catch(() => {
        if (active) setResolvedUri(null);
      });

    return () => {
      active = false;
    };
  }, [avatarPath]);

  const uri = previewUri ?? resolvedUri;

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full border border-border bg-primary-soft"
      style={{ width: size, height: size }}
      accessibilityLabel="Profile photo"
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" />
      ) : (
        <Text
          className="font-inter-semibold text-primary"
          style={{ fontSize: Math.max(12, Math.round(size * 0.36)) }}
        >
          {getProfileInitials(name, email)}
        </Text>
      )}
    </View>
  );
}
