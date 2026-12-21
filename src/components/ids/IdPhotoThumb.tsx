import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { getCachedVaultSignedUrl } from "@/lib/signedUrlCache";
import { hearthTokens } from "@/theme/tokens";

export type IdPhotoThumbProps = {
  /** Private `vault` Storage object path (`<userId>/...`) — never a public URL. */
  filePath: string;
  /** "front" / "back" caption used for accessibility. */
  sideLabel: string;
  width: number | "full";
  height: number;
};

function isPdfPath(path: string): boolean {
  return path.trim().toLowerCase().endsWith(".pdf");
}

/**
 * Private ID scan preview (v1.4): resolves a short-lived signed URL via
 * `getVaultSignedUrl` (no public URLs, nothing cached publicly — the signed
 * URL lives only in component state and is re-resolved per mount). PDF paths
 * render a private-PDF chip instead of an image.
 */
export function IdPhotoThumb({ filePath, sideLabel, width, height }: IdPhotoThumbProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const pdf = isPdfPath(filePath);
  const sizeStyle = { width: width === "full" ? ("100%" as const) : width, height };

  useEffect(() => {
    if (pdf) return;
    let active = true;
    setUrl(null);
    setFailed(false);
    getCachedVaultSignedUrl(filePath, 300)
      .then((signed) => {
        if (active) setUrl(signed);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [filePath, pdf]);

  if (pdf) {
    return (
      <View
        className="flex-row items-center justify-center rounded-xl border border-border bg-surface-secondary px-3"
        style={sizeStyle}
      >
        <Ionicons name="document-lock-outline" size={18} color={hearthTokens.colors.primary} />
        <Text className="ml-1.5 font-inter-semibold text-xs text-text-secondary">
          Private PDF
        </Text>
      </View>
    );
  }

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-secondary"
      style={sizeStyle}
    >
      {url ? (
        <Image
          source={{ uri: url }}
          style={sizeStyle}
          resizeMode="cover"
          accessibilityLabel={`ID ${sideLabel} scan`}
          onError={() => setFailed(true)}
        />
      ) : failed ? (
        <Text className="px-2 text-center font-inter-regular text-[10px] text-text-secondary">
          Preview unavailable
        </Text>
      ) : (
        <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
      )}
    </View>
  );
}
