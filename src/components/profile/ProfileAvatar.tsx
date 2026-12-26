import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Image, type ImageErrorEventData } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

import { getShortImageErrorReason, getStorageErrorInfo } from "@/lib/privateImage";
import { getProfileInitials, isExternalAvatarUrl } from "@/lib/profileRules";
import { getCachedAvatarSignedUrl, invalidateSignedUrl } from "@/lib/signedUrlCache";
import { keepwellTokens } from "@/theme/tokens";

export type ProfileAvatarProps = {
  /** Storage object path from `profiles.avatar_url` (or a legacy http URL). */
  avatarPath?: string | null;
  /** Local picked-image URI shown before upload. */
  previewUri?: string | null;
  name?: string | null;
  email?: string | null;
  size?: number;
  /** Bump after upload / retry to re-resolve the signed URL. */
  refreshKey?: number | string;
  /** Called when the photo fails to resolve or load (screens can show an inline note). */
  onLoadError?: (message?: string) => void;
  /** Optional retry hook: a small retry control appears over the initials after a failure. */
  onRetry?: () => void;
  /**
   * Show the short error reason as a caption under the circle after a failure
   * (v1.5.3, default true). Screens with their own inline error row (Profile)
   * pass false and render the reason there instead.
   */
  showErrorReason?: boolean;
};

interface ResolvedAvatar {
  path: string;
  uri: string;
}

/**
 * Circular avatar that resolves private `avatars` Storage paths to 1-hour
 * signed URLs (through the in-memory signed-URL cache) and renders them with
 * `expo-image` (v1.5.2: fixes Android loads - the old core `<Image>` +
 * cache-busting query string kept failing / re-downloading). A failed resolve or
 * load invalidates the cached URL, always falls back to the initials badge (never
 * a blank circle), and offers a small retry control when `onRetry` is provided.
 */
export function ProfileAvatar({
  avatarPath,
  previewUri,
  name,
  email,
  size = 44,
  refreshKey = 0,
  onLoadError,
  onRetry,
  showErrorReason = true,
}: ProfileAvatarProps) {
  const [resolved, setResolved] = useState<ResolvedAvatar | null>(null);
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const path = avatarPath?.trim() ?? "";

  useEffect(() => {
    let active = true;
    setFailedPath(null);
    setReason(null);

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

    getCachedAvatarSignedUrl(path, { force: attempt > 0 })
      .then((uri) => {
        if (active) setResolved({ path, uri });
      })
      .catch((error: unknown) => {
        if (!active) return;
        // Keep a same-path URL while it may still be valid; drop a different-path
        // URL so a removed/replaced photo never lingers. The initials badge renders.
        setResolved((current) => (current && current.path === path ? current : null));
        setFailedPath(path);
        const info = getStorageErrorInfo(error, "Could not load your photo.");
        const shortReason = getShortImageErrorReason(info.message);
        setReason(shortReason);
        onLoadError?.(shortReason);
      });

    return () => {
      active = false;
    };
  }, [path, refreshKey, attempt]);

  const resolvedUri = resolved && resolved.path === path && failedPath !== path ? resolved.uri : null;
  const baseUri = previewUri ?? resolvedUri;
  const isRemoteAvatar = typeof baseUri === "string" && /^https?:\/\//i.test(baseUri);
  const failed = path.length > 0 && failedPath === path && !previewUri;
  const caption = failed && !baseUri && showErrorReason ? reason : null;

  const handleRetry = () => {
    if (path.length > 0 && !isExternalAvatarUrl(path)) invalidateSignedUrl(path);
    setFailedPath(null);
    setReason(null);
    setAttempt((current) => current + 1);
    onRetry?.();
  };

  const handleImageError = (event: ImageErrorEventData) => {
    if (path.length > 0 && !isExternalAvatarUrl(path)) invalidateSignedUrl(path);
    setFailedPath(path);
    const message = getShortImageErrorReason(event.error?.trim() || "Could not load your photo.");
    setReason(message);
    onLoadError?.(message);
  };

  const retrySize = Math.max(20, Math.round(size * 0.36));

  return (
    <View className="items-center">
      <View
        className="items-center justify-center overflow-hidden rounded-full border border-border bg-primary-soft"
        style={{ width: size, height: size }}
        accessibilityLabel="Profile photo"
      >
        {baseUri ? (
          <Image
            key={`${baseUri}:${String(refreshKey)}:${attempt}`}
            source={{ uri: baseUri }}
            style={{ width: size, height: size }}
            contentFit="cover"
            cachePolicy={isRemoteAvatar ? "memory-disk" : "none"}
            transition={120}
            accessibilityLabel="Profile photo"
            onError={handleImageError}
            onLoad={() => {
              setFailedPath(null);
              setReason(null);
            }}
          />
        ) : (
          <Text
            className="font-inter-semibold text-primary"
            style={{ fontSize: Math.max(12, Math.round(size * 0.36)) }}
          >
            {getProfileInitials(name, email)}
          </Text>
        )}
        {failed && !baseUri && onRetry ? (
          <Pressable
            onPress={handleRetry}
            accessibilityRole="button"
            accessibilityLabel="Retry loading profile photo"
            hitSlop={8}
            className="absolute items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
            style={{ right: 0, bottom: 0, width: retrySize, height: retrySize }}
          >
            <Ionicons
              name="refresh"
              size={Math.max(10, Math.round(retrySize * 0.55))}
              color={keepwellTokens.colors.primary}
            />
          </Pressable>
        ) : null}
      </View>
      {caption ? (
        <Text
          numberOfLines={2}
          className="mt-1 max-w-[150px] text-center font-inter-regular text-[10px] leading-[12px] text-text-secondary"
        >
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
