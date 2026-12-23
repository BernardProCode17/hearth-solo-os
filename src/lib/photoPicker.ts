import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";

import { getImageExtensionForMime, inferImageMimeType } from "@/lib/privateImage";
import { validateVaultFile } from "@/lib/vaultRules";
import type { VaultFileInput } from "@/lib/vaultStorage";

/**
 * Shared photo-library picker for private `vault` attachments (v1.6.1 — Notes).
 * Mirrors the Maintenance photo picker exactly: native permission request,
 * `launchImageLibraryAsync(["images"], quality 0.7, multi-select)`, MIME
 * inference (HEIC/HEIF aware) + the strict `validateVaultFile` allowlist/size
 * check, and a `<prefix>-<ts>.<ext>` fallback name. Bytes are read later by
 * `uploadVaultFile` through `readPickedFileBytes` (expo-file-system on native),
 * so Android HEIC/bytes uploads behave the same as Maintenance photos.
 */
export interface PickedPhoto extends VaultFileInput {
  mimeType: string;
}

export interface PickPhotosResult {
  photos: PickedPhoto[];
  /** First rejected-file reason, when any picked asset failed validation. */
  error: string | null;
  canceled: boolean;
}

export async function pickPhotosFromLibrary(options: {
  /** How many photos may still be added (selectionLimit + slice cap). */
  limit: number;
  /** Fallback file-name prefix, e.g. "note-photo". */
  namePrefix: string;
  /** Native permission-denied message. */
  permissionMessage: string;
}): Promise<PickPhotosResult> {
  const { limit, namePrefix, permissionMessage } = options;
  if (limit <= 0) {
    return { photos: [], error: null, canceled: true };
  }
  try {
    if (Platform.OS !== "web") {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        return { photos: [], error: permissionMessage, canceled: false };
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsMultipleSelection: true,
      selectionLimit: limit,
    });
    if (result.canceled) {
      return { photos: [], error: null, canceled: true };
    }
    const photos: PickedPhoto[] = [];
    let rejected: string | null = null;
    for (const asset of result.assets) {
      const mimeType =
        inferImageMimeType({ mimeType: asset.mimeType, fileName: asset.fileName ?? asset.uri }) ??
        "image/jpeg";
      const check = validateVaultFile({ mimeType, size: asset.fileSize ?? null });
      if (!check.ok) {
        rejected = rejected ?? check.error;
        continue;
      }
      const extension = getImageExtensionForMime(check.mimeType);
      photos.push({
        uri: asset.uri,
        name: asset.fileName ?? `${namePrefix}-${Date.now()}.${extension}`,
        mimeType: check.mimeType,
        size: asset.fileSize ?? null,
      });
    }
    return { photos: photos.slice(0, limit), error: rejected, canceled: false };
  } catch {
    return { photos: [], error: "Could not open your photo library. Please try again.", canceled: false };
  }
}
