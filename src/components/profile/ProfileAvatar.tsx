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
  /** Bump to refresh the 1-hour signed URL (focus, pull-to-refresh, after upload). */
  refreshKey?: number | string;
};

interface ResolvedAvatar {
  path: string;
  uri: string;
}

/** Circular avatar that resolves private Storage paths to 1-hour signed URLs. */
export function ProfileAvatar({
  avatarPath,
  previewUri,
  name,
  email,
  size = 44,
  refreshKey = 0,
}: ProfileAvatarProps) {
  const [resolved, setResolved] = useState<ResolvedAvatar | null>(null);
  const path = avatarPath?.trim() ?? "";

  useEffect(() => {
    let active = true;

    if (path.length === 0) {
      setResolved(null);
      return () => {
        active = false;
      };
    }
    if (isExternalAvatarUrl(path)) {
      setResolved({ path, uri: path });
      return () => {
        active = false;
      };
    }

    getAvatarSignedUrl(path)
      .then((uri) => {
        if (active) setResolved({ path, uri });
      })
      .catch(() => {
        if (!active) return;
        // Keep a same-path URL while it may still be valid; drop a different-path
        // URL so a removed/replaced photo never lingers.
        setResolved((current) => (current && current.path === path ? current : null));
      });

    return () => {
      active = false;
    };
  }, [path, refreshKey]);

  const resolvedUri = resolved && resolved.path === path ? resolved.uri : null;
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
