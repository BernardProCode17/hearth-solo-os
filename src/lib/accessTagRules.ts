/**
 * Pure access-tag rules (v1.12.0): the server-managed `profiles.access_tags`
 * values (admin | promoter | tester), their badge labels/tones, and the admin
 * check used by the Support Inbox gate. Zero runtime dependencies so this file
 * can be executed directly with Node.
 *
 * Access tags are managed on the server (migration 027 - the profiles guard
 * trigger blocks end-user writes to `access_tags` and `is_admin`). Regular
 * accounts have `access_tags = []`, so every helper here returns empty/false
 * and the UI renders nothing at all for them.
 */

import type { AccessTag } from "@/types/contracts";

export const ACCESS_TAGS: readonly AccessTag[] = ["admin", "promoter", "tester"];

export const ACCESS_TAG_LABELS: Record<AccessTag, string> = {
  admin: "Admin",
  promoter: "Promoter",
  tester: "Tester",
};

/** Badge tones (subset of the Badge component tones - kept local so this file stays pure). */
export type AccessTagTone = "primary" | "success" | "warning";

export const ACCESS_TAG_TONES: Record<AccessTag, AccessTagTone> = {
  admin: "primary",
  promoter: "success",
  tester: "warning",
};

export interface AccessTagBadge {
  tag: AccessTag;
  label: string;
  tone: AccessTagTone;
}

/** Minimal profile shape the helpers read (`profiles.access_tags` / `profiles.is_admin`). */
export interface AccessTagSource {
  is_admin?: boolean | null;
  access_tags?: unknown;
}

export function isAccessTag(value: unknown): value is AccessTag {
  return typeof value === "string" && (ACCESS_TAGS as readonly string[]).includes(value);
}

/** Normalize a stored value (array / null / unknown) into a clean, ordered, deduped tag list. */
export function normalizeAccessTags(input: unknown): AccessTag[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<AccessTag>();
  for (const value of input) {
    if (isAccessTag(value)) seen.add(value);
  }
  return ACCESS_TAGS.filter((tag) => seen.has(tag));
}

/** True when the profile holds the given tag (`is_admin` counts as admin for pre-migration rows). */
export function hasAccessTag(profile: AccessTagSource | null | undefined, tag: AccessTag): boolean {
  if (!profile) return false;
  if (normalizeAccessTags(profile.access_tags).includes(tag)) return true;
  return tag === "admin" && profile.is_admin === true;
}

/** Admin access = the admin tag or the is_admin mirror - gates the Support Inbox. */
export function hasAdminAccess(profile: AccessTagSource | null | undefined): boolean {
  return hasAccessTag(profile, "admin");
}

/**
 * Subtle Admin / Promoter / Tester badges for a profile - an empty list for
 * regular accounts (zero UI, no placeholder). An is_admin row without tags
 * (pre-migration) still yields an Admin badge.
 */
export function getAccessTagBadges(
  profile: AccessTagSource | null | undefined,
): AccessTagBadge[] {
  const badges: AccessTagBadge[] = normalizeAccessTags(profile?.access_tags).map((tag) => ({
    tag,
    label: ACCESS_TAG_LABELS[tag],
    tone: ACCESS_TAG_TONES[tag],
  }));
  if (profile?.is_admin === true && !badges.some((badge) => badge.tag === "admin")) {
    badges.unshift({ tag: "admin", label: ACCESS_TAG_LABELS.admin, tone: ACCESS_TAG_TONES.admin });
  }
  return badges;
}