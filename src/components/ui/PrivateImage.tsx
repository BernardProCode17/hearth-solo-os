import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Image, type ImageErrorEventData } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { getStorageErrorInfo } from "@/lib/privateImage";
import {
  getCachedAvatarSignedUrl,
  getCachedVaultSignedUrl,
  invalidateSignedUrl,
} from "@/lib/signedUrlCache";
import { hearthTokens } from "@/theme/tokens";

export type PrivateImageProps = {
  /** Which private bucket the object path belongs to (default "vault"). */
  bucket?: "vault" | "avatars";
  /** Private Storage object path (never a public URL). */
  storagePath: string;
  /** Signed-URL TTL in seconds for vault objects (default 300; avatars use 1 h). */
  expiresIn?: number;
  contentFit?: "cover" | "contain";
  accessibilityLabel: string;
  /** Compact tile (tiny thumbnails): retry pill only, no error copy. */
  compact?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** Called with a short reason when the link or the image fails. */
  onLoadError?: (message: string) => void;
};

/**
 * Private Storage image (v1.5.2): resolves a short-lived signed URL through the
 * shared cache and renders it with `expo-image` (Glide on Android, so common
 * Android formats decode reliably and the disk cache is used). A failed link or
 * decode invalidates the cached URL and shows a clear Retry state instead of a
 * blank box; Retry re-signs and remounts the image.
 */
export function PrivateImage({
  bucket = "vault",
  storagePath,
  expiresIn = 300,
  contentFit = "cover",
  accessibilityLabel,
  compact = false,
  className,
  style,
  onLoadError,
}: PrivateImageProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [uri, setUri] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setReason(null);
    setUri(null);

    const request =
      bucket === "avatars"
        ? getCachedAvatarSignedUrl(storagePath, { force: attempt > 0 })
        : getCachedVaultSignedUrl(storagePath, expiresIn);

    request
      .then((signed) => {
        if (!active) return;
        setUri(signed);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        const info = getStorageErrorInfo(error, "Could not create a secure link for this photo.");
        setUri(null);
        setStatus("error");
        setReason(info.message);
        onLoadError?.(info.message);
      });

    return () => {
      active = false;
    };
  }, [bucket, storagePath, expiresIn, attempt]);

  const handleImageError = (event: ImageErrorEventData) => {
    // The cached signed URL cannot be trusted after a failed load: drop it so
    // Retry (or the next mount) signs a brand-new one.
    invalidateSignedUrl(storagePath);
    const message = event.error?.trim() || "The image could not be loaded.";
    setStatus("error");
    setReason(message);
    onLoadError?.(message);
  };

  const handleRetry = () => {
    invalidateSignedUrl(storagePath);
    setAttempt((current) => current + 1);
  };

  return (
    <View
      className={cn(
        "items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-secondary",
        className,
      )}
      style={style}
    >
      {status === "ready" && uri ? (
        <Image
          key={`${uri}:${attempt}`}
          source={{ uri }}
          style={{ width: "100%", height: "100%" }}
          contentFit={contentFit}
          cachePolicy="memory-disk"
          transition={120}
          accessibilityLabel={accessibilityLabel}
          onError={handleImageError}
        />
      ) : status === "error" ? (
        compact ? (
          <Pressable
            onPress={handleRetry}
            accessibilityRole="button"
            accessibilityLabel={`Retry loading ${accessibilityLabel}`}
            hitSlop={6}
            className="items-center justify-center rounded-full border border-primary bg-surface px-2.5 py-1 active:opacity-80"
          >
            <Text className="font-inter-semibold text-[10px] text-primary">Retry</Text>
          </Pressable>
        ) : (
          <View className="items-center px-2">
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color={hearthTokens.colors.textSecondary}
            />
            <Text className="mt-1 text-center font-inter-medium text-xs text-text-primary">
              Couldn&apos;t load this photo
            </Text>
            {reason ? (
              <Text
                numberOfLines={2}
                className="mt-0.5 text-center font-inter-regular text-[10px] text-text-secondary"
              >
                {reason}
              </Text>
            ) : null}
            <Pressable
              onPress={handleRetry}
              accessibilityRole="button"
              accessibilityLabel={`Retry loading ${accessibilityLabel}`}
              hitSlop={6}
              className="mt-2 rounded-full border border-primary bg-surface px-3 py-1 active:opacity-80"
            >
              <Text className="font-inter-semibold text-xs text-primary">Retry</Text>
            </Pressable>
          </View>
        )
      ) : (
        <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
      )}
    </View>
  );
}
