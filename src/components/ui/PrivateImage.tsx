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
import { getShortImageErrorReason, getStorageErrorInfo } from "@/lib/privateImage";
import {
  getCachedAvatarSignedUrl,
  getCachedVaultSignedUrl,
  invalidateSignedUrl,
} from "@/lib/signedUrlCache";
import { keepwellTokens } from "@/theme/tokens";

export type PrivateImageProps = {
  /** Which private bucket the object path belongs to (default "vault"). */
  bucket?: "vault" | "avatars";
  /** Private Storage object path (never a public URL). */
  storagePath: string;
  /** Signed-URL TTL in seconds for vault objects (default 300; avatars use 1 h). */
  expiresIn?: number;
  contentFit?: "cover" | "contain";
  accessibilityLabel: string;
  /** Compact tile (tiny thumbnails): retry pill + short reason caption. */
  compact?: boolean;
  /**
   * Optional tile press (e.g. open a viewer / expand a scan). While loading or
   * ready the tile itself becomes the single pressable control; in the error
   * state only the Retry pill is pressable, so a Retry button is never nested
   * inside another pressable (v1.5.3 web nested-button fix).
   */
  onPress?: () => void;
  /** Accessibility label for the pressable tile (defaults to accessibilityLabel). */
  pressAccessibilityLabel?: string;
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
  onPress,
  pressAccessibilityLabel,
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
        const shortReason = getShortImageErrorReason(info.message);
        setUri(null);
        setStatus("error");
        setReason(shortReason);
        onLoadError?.(shortReason);
      });

    return () => {
      active = false;
    };
  }, [bucket, storagePath, expiresIn, attempt]);

  const handleImageError = (event: ImageErrorEventData) => {
    // The cached signed URL cannot be trusted after a failed load: drop it so
    // Retry (or the next mount) signs a brand-new one.
    invalidateSignedUrl(storagePath);
    const message = getShortImageErrorReason(
      event.error?.trim() || "The image could not be loaded.",
    );
    setStatus("error");
    setReason(message);
    onLoadError?.(message);
  };

  const handleRetry = () => {
    invalidateSignedUrl(storagePath);
    setAttempt((current) => current + 1);
  };

  const errorContent = compact ? (
    <View className="items-center px-1">
      <Pressable
        onPress={handleRetry}
        accessibilityRole="button"
        accessibilityLabel={`Retry loading ${accessibilityLabel}`}
        hitSlop={6}
        className="items-center justify-center rounded-full border border-primary bg-surface px-2.5 py-1 active:opacity-80"
      >
        <Text className="font-inter-semibold text-[10px] text-primary">Retry</Text>
      </Pressable>
      {reason ? (
        <Text
          numberOfLines={2}
          className="mt-0.5 text-center font-inter-regular text-[9px] leading-[11px] text-text-secondary"
        >
          {reason}
        </Text>
      ) : null}
    </View>
  ) : (
    <View className="items-center px-2">
      <Ionicons name="alert-circle-outline" size={20} color={keepwellTokens.colors.textSecondary} />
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
  );

  const content =
    status === "error" ? (
      errorContent
    ) : status === "ready" && uri ? (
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
    ) : (
      <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
    );

  // Only one pressable per tile: Retry alone in the error state, the tile
  // itself while loading/ready — never a Retry button inside another Pressable.
  const tilePressable = Boolean(onPress) && status !== "error";

  return (
    <View
      className={cn(
        "items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-secondary",
        className,
      )}
      style={style}
    >
      {tilePressable ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={pressAccessibilityLabel ?? accessibilityLabel}
          className="h-full w-full items-center justify-center active:opacity-80"
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
    </View>
  );
}
