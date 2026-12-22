import { PrivateImage } from "@/components/ui";

export type ConditionPhotoThumbProps = {
  /** Private `vault` Storage object path from `condition_logs.photo_path`. */
  photoPath: string;
  size?: number;
};

/**
 * Private condition photo thumbnail (v1.5.2): `PrivateImage` resolves the signed
 * URL, renders with `expo-image`, and shows a Retry pill instead of a blank box
 * when the link or decode fails.
 */
export function ConditionPhotoThumb({ photoPath, size = 88 }: ConditionPhotoThumbProps) {
  return (
    <PrivateImage
      storagePath={photoPath}
      accessibilityLabel="Room condition photo"
      style={{ width: size, height: size }}
      compact
    />
  );
}
