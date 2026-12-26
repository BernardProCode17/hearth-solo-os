import { View } from "react-native";

import { Badge } from "@/components/ui";
import { getAccessTagBadges } from "@/lib/accessTagRules";
import { cn } from "@/lib/cn";

export type AccessTagBadgesProps = {
  /** `profiles.access_tags` (server-managed, migration 027). */
  accessTags?: unknown;
  /** `profiles.is_admin` mirror (pre-migration fallback). */
  isAdmin?: boolean | null;
  className?: string;
};

/**
 * Subtle Admin / Promoter / Tester pills for Profile and Settings (v1.12.0,
 * migration 027). Renders nothing at all when the account has no access tag —
 * regular users never see an empty row, a placeholder, or any upgrade nag.
 */
export function AccessTagBadges({ accessTags, isAdmin, className }: AccessTagBadgesProps) {
  const badges = getAccessTagBadges({ access_tags: accessTags, is_admin: isAdmin });
  if (badges.length === 0) return null;
  return (
    <View className={cn("flex-row flex-wrap items-center gap-1.5", className)}>
      {badges.map((badge) => (
        <Badge key={badge.tag} label={badge.label} tone={badge.tone} />
      ))}
    </View>
  );
}