import { devLog, getErrorDetail } from "@/lib/devLog";
import { readPickedFileBytes } from "@/lib/localFile";
import {
  formatStorageErrorForDisplay,
  getStorageErrorInfo,
  normalizeStorageObjectPath,
} from "@/lib/privateImage";
import { supabase } from "@/lib/supabase";
import {
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  buildAvatarStoragePath,
  validateAvatarFile,
} from "@/lib/profileRules";
import { getUploadBytesError } from "@/lib/uploadRules";
import type { ProfileRow, ProfileUpdate } from "@/types/contracts";

/**
 * Profile data + private avatar Storage access (`avatars` bucket from
 * `005_avatars_storage.sql`, kept `public = false`). `profiles.avatar_url`
 * stores the object path; screens resolve a 1-hour signed URL via
 * `createSignedUrl` for display (never `getPublicUrl`).
 */

/** Signed avatar URLs are valid for 1 hour and refreshed on focus/refresh/upload. */
export const AVATAR_SIGNED_URL_EXPIRES_IN = 3600;

export type ProfileUpdateInput = Pick<
  ProfileUpdate,
  | "full_name"
  | "preferred_name"
  | "email"
  | "phone"
  | "address"
  | "address_unit"
  | "avatar_url"
  | "emergency_contact_name"
  | "emergency_contact_phone"
  | "country_code"
  | "region_code"
  | "currency_code"
  | "tax_inclusive"
  | "tax_mode"
  | "language_code"
  | "custom_tax_rate"
  | "city_label"
  | "postal_code"
  | "has_transport"
  | "transport_types"
  | "property_name"
>;

export interface AvatarFileInput {
  uri: string;
  mimeType?: string | null;
  size?: number | null;
}

/** Update the signed-in user's `profiles` row and return the verified row. */
export async function updateProfile(
  userId: string,
  patch: ProfileUpdateInput,
): Promise<ProfileRow> {
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Profile not found or changes could not be saved.");
  return data;
}

/** Upload an image to the private `avatars` bucket and return its Storage path. */
export async function uploadAvatar(userId: string, file: AvatarFileInput): Promise<string> {
  const check = validateAvatarFile({ mimeType: file.mimeType, size: file.size });
  if (!check.ok) throw new Error(check.error);

  const storagePath = buildAvatarStoragePath(userId, file.mimeType);

  let bytes: ArrayBuffer;
  try {
    // v1.5.3: expo-file-system on native, browser fetch with an ok-check on
    // web — never upload an HTTP error body (the old Android "File not found").
    bytes = await readPickedFileBytes(file.uri);
  } catch (error) {
    const detail = getErrorDetail(error);
    devLog("Avatar upload could not read the selected photo", detail);
    throw new Error(
      __DEV__
        ? `Could not read the selected photo (${detail}). Please try again.`
        : "Could not read the selected photo. Please try again.",
    );
  }
  const bytesError = getUploadBytesError(bytes, {
    maxBytes: AVATAR_MAX_BYTES,
    emptyMessage: "The selected photo is empty.",
    unreadableMessage: "Could not read the selected photo. Please try again.",
    tooLargeMessage: "Choose a photo smaller than 5 MB.",
  });
  if (bytesError) throw new Error(bytesError);

  const normalizedMime = file.mimeType?.trim().toLowerCase();
  const contentType = normalizedMime === "image/jpg" ? "image/jpeg" : (normalizedMime || "image/jpeg");
  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(storagePath, bytes, { contentType, upsert: false });

  if (error) {
    throw new Error(error.message || "Could not upload your photo.");
  }
  return storagePath;
}

export async function getAvatarSignedUrl(
  storagePath: string,
  expiresIn: number = AVATAR_SIGNED_URL_EXPIRES_IN,
): Promise<string> {
  const objectPath = normalizeStorageObjectPath("avatars", storagePath);
  if (!objectPath) {
    throw new Error("This photo path is not a valid private avatar path.");
  }
  const { data, error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(objectPath, expiresIn);

  if (error || !data) {
    const info = getStorageErrorInfo(error, "Could not load your photo.");
    throw new Error(formatStorageErrorForDisplay(info));
  }
  return data.signedUrl;
}

/** Best-effort cleanup for a replaced/removed avatar object. */
export async function removeAvatarFile(storagePath: string): Promise<void> {
  const trimmed = storagePath.trim();
  if (trimmed.length === 0) return;
  const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([trimmed]);
  if (error) throw new Error(error.message || "Could not remove the stored photo.");
}

export function getProfileErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while saving your profile. Please try again.";
}
