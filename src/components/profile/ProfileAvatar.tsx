import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";

import { getCachedAvatarSignedUrl } from "@/lib/signedUrlCache";
import { getProfileInitials, isExternalAvatarUrl } from "@/lib/profileRules";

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
  /** Called when the photo fails to resolve or load (screens can show an inline note). */
  onLoadError?: () => void;
};

interface ResolvedAvatar {
  path: string;
  uri: string;
}

/**
 * Circular avatar that resolves private `avatars` Storage paths to 1-hour
 * signed URLs (through the in-memory signed-URL cache). v1.5 UI 3 hardening:
 * an `onError`/resolve failure always falls back to the initials badge (never a
 * blank circle), and a refreshKey bump cache-busts the resolved URL after a new
 * upload, focus, or pull-to-refresh.
 */
export function ProfileAvatar({
  avatarPath,
  previewUri,
  name,
  email,
  size = 44,
  refreshKey = 0,
  onLoadError,
}: ProfileAvatarProps) {
  const [resolved, setResolved] = useState<ResolvedAvatar | null>(null);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const path = avatarPath?.trim() ?? "";

  useEffect(() => {
    let active = true;
    setFailedUri(null);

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

    getCachedAvatarSignedUrl(path, { force: Boolean(refreshKey) })
      .then((uri) => {
        if (active) setResolved({ path, uri });
      })
      .catch(() => {
        if (!active) return;
        // Keep a same-path URL while it may still be valid; drop a different-path
        // URL so a removed/replaced photo never lingers. The initials badge renders.
        setResolved((current) => (current && current.path === path ? current : null));
        onLoadError?.();
      });

    return () => {
      active = false;
    };
  }, [path, refreshKey]);

  const resolvedUri = resolved && resolved.path === path ? resolved.uri : null;
  const baseUri = previewUri ?? resolvedUri;
  // Cache-bust remote URLs on a refreshKey bump (local file/content URIs stay as-is).
  const uri =
    baseUri && /^https?:\/\//i.test(baseUri)
      ? `${baseUri}${baseUri.includes("?") ? "&" : "?"}cb=${String(refreshKey)}`
      : baseUri;
  const showImage = Boolean(uri) && failedUri !== uri;

  const handleError = () => {
    if (uri) setFailedUri(uri);
    onLoadError?.();
  };

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full border border-border bg-primary-soft"
      style={{ width: size, height: size }}
      accessibilityLabel="Profile photo"
    >
      {showImage && uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessibilityLabel="Profile photo"
          onError={handleError}
          onLoad={() => setFailedUri(null)}
        />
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
