import { getProfileInitials, isLikelyEmail } from "@/lib/profileRules";
import { getCountryLabel, isKnownCountry, normalizeCountryCode } from "@/lib/regionalTypes";
import type {
  ContactRelationship,
  ContactSocialLink,
  IsoTimestamp,
} from "@/types/contracts";

/**
 * Pure contact book rules (v1.4 + v1.9.0 Batch 3): relationship options, draft
 * validation (structured address + multiple social links), search + filtering,
 * favorites-first sorting, initials, and tel:/mailto: link builders. Zero
 * runtime dependencies beyond pure helpers.
 */

export const CONTACT_RELATIONSHIP_OPTIONS: { value: ContactRelationship; label: string }[] = [
  { value: "family", label: "Family" },
  { value: "friend", label: "Friend" },
  { value: "landlord", label: "Landlord" },
  { value: "emergency", label: "Emergency" },
  { value: "service", label: "Service" },
  { value: "work", label: "Work" },
  { value: "other", label: "Other" },
];

export function isContactRelationship(value: unknown): value is ContactRelationship {
  return (
    typeof value === "string" &&
    CONTACT_RELATIONSHIP_OPTIONS.some((option) => option.value === value)
  );
}

export function getContactRelationshipLabel(value: string | null | undefined): string {
  const match = CONTACT_RELATIONSHIP_OPTIONS.find((option) => option.value === value);
  return match?.label ?? "Other";
}

/** Platforms offered per social handle row (v1.9.0). */
export const SOCIAL_PLATFORM_OPTIONS: { value: string; label: string }[] = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "x", label: "X / Twitter" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "tiktok", label: "TikTok" },
  { value: "website", label: "Website" },
  { value: "other", label: "Other" },
];

/** Maximum social handle rows per contact. */
export const MAX_CONTACT_SOCIAL_LINKS = 8;

export function isSocialPlatform(value: unknown): value is string {
  return (
    typeof value === "string" && SOCIAL_PLATFORM_OPTIONS.some((option) => option.value === value)
  );
}

export function getSocialPlatformLabel(value: string | null | undefined): string {
  const match = SOCIAL_PLATFORM_OPTIONS.find((option) => option.value === value);
  return match?.label ?? "Other";
}

/** New empty social link row (stable id for list keys). */
export function createSocialLink(platform = "instagram"): ContactSocialLink {
  return {
    id: `sl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    platform,
    value: "",
  };
}

/** Trim + drop empty handles + normalise unknown platforms to "other". */
export function normalizeSocialLinks(
  links: ContactSocialLink[] | null | undefined,
): ContactSocialLink[] {
  if (!Array.isArray(links)) return [];
  const cleaned: ContactSocialLink[] = [];
  for (const link of links) {
    if (!link || typeof link.value !== "string") continue;
    const value = link.value.trim();
    if (value.length === 0) continue;
    cleaned.push({
      id: typeof link.id === "string" && link.id.length > 0 ? link.id : createSocialLink().id,
      platform: isSocialPlatform(link.platform) ? link.platform : "other",
      value,
    });
    if (cleaned.length >= MAX_CONTACT_SOCIAL_LINKS) break;
  }
  return cleaned;
}

export interface ContactLike {
  id: string;
  full_name: string;
  relationship: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  /** Structured address parts (v1.9.0, migration 022). */
  address_unit?: string | null;
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  country_code?: string | null;
  social_handles: string | null;
  /** Multiple social handles/links (v1.9.0, migration 022). */
  social_links?: ContactSocialLink[] | null;
  notes: string | null;
  is_favorite: boolean;
  updated_at?: IsoTimestamp;
  created_at?: IsoTimestamp;
}

export interface ContactDraftInput {
  fullName: string;
  relationship: ContactRelationship;
  phone: string;
  email: string;
  /** Street address line. */
  address: string;
  addressUnit: string;
  city: string;
  region: string;
  postalCode: string;
  countryCode: string;
  /** Legacy single-text handles (kept so older rows are never lost). */
  socialHandles: string;
  socialLinks: ContactSocialLink[];
  notes: string;
  isFavorite: boolean;
}

export interface ContactPayload {
  full_name: string;
  relationship: ContactRelationship;
  phone: string | null;
  email: string | null;
  address: string | null;
  address_unit: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country_code: string | null;
  social_handles: string | null;
  social_links: ContactSocialLink[];
  notes: string | null;
  is_favorite: boolean;
}

export type ContactDraftResult =
  | { ok: true; payload: ContactPayload }
  | { ok: false; error: string };

export function buildContactDraft(contact: ContactLike | null): ContactDraftInput {
  if (!contact) {
    return {
      fullName: "",
      relationship: "other",
      phone: "",
      email: "",
      address: "",
      addressUnit: "",
      city: "",
      region: "",
      postalCode: "",
      countryCode: "",
      socialHandles: "",
      socialLinks: [],
      notes: "",
      isFavorite: false,
    };
  }
  return {
    fullName: contact.full_name,
    relationship: isContactRelationship(contact.relationship) ? contact.relationship : "other",
    phone: contact.phone ?? "",
    email: contact.email ?? "",
    address: contact.address ?? "",
    addressUnit: contact.address_unit ?? "",
    city: contact.city ?? "",
    region: contact.region ?? "",
    postalCode: contact.postal_code ?? "",
    countryCode: contact.country_code ?? "",
    socialHandles: contact.social_handles ?? "",
    socialLinks: normalizeSocialLinks(contact.social_links),
    notes: contact.notes ?? "",
    isFavorite: contact.is_favorite,
  };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalField(
  value: string,
  label: string,
  maxLength: number,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (trimmed.length > maxLength) {
    return { ok: false, error: `Keep the ${label} under ${maxLength + 1} characters.` };
  }
  return { ok: true, value: trimmed };
}

export function validateContactDraft(draft: ContactDraftInput): ContactDraftResult {
  const fullName = draft.fullName.trim();
  if (fullName.length === 0) return { ok: false, error: "Enter a contact name." };
  if (!isContactRelationship(draft.relationship)) {
    return { ok: false, error: "Choose a relationship." };
  }

  const email = blankToNull(draft.email);
  if (email && !isLikelyEmail(email)) {
    return { ok: false, error: "Enter a valid email address, or leave it blank." };
  }

  const phone = blankToNull(draft.phone);
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || !/^[+\d\s().-]+$/.test(phone)) {
      return { ok: false, error: "Enter a valid phone number, or leave it blank." };
    }
  }

  const unit = optionalField(draft.addressUnit, "unit", 20);
  if (!unit.ok) return unit;
  const city = optionalField(draft.city, "city", 60);
  if (!city.ok) return city;
  const region = optionalField(draft.region, "region or state", 40);
  if (!region.ok) return region;
  const postalCode = optionalField(draft.postalCode, "postal code", 12);
  if (!postalCode.ok) return postalCode;

  let countryCode: string | null = null;
  const countryRaw = draft.countryCode.trim();
  if (countryRaw.length > 0) {
    const normalized = normalizeCountryCode(countryRaw);
    if (!isKnownCountry(normalized)) {
      return { ok: false, error: "Choose a country from the list." };
    }
    countryCode = normalized;
  }

  return {
    ok: true,
    payload: {
      full_name: fullName,
      relationship: draft.relationship,
      phone,
      email,
      address: blankToNull(draft.address),
      address_unit: unit.value,
      city: city.value,
      region: region.value,
      postal_code: postalCode.value,
      country_code: countryCode,
      social_handles: blankToNull(draft.socialHandles),
      social_links: normalizeSocialLinks(draft.socialLinks),
      notes: blankToNull(draft.notes),
      is_favorite: Boolean(draft.isFavorite),
    },
  };
}

/**
 * One-line address for the contact card: "Unit 5 123 Main St · Vancouver, BC
 * V6B 1A1 · Canada". Blank parts are skipped; falls back to the legacy street
 * line when no structured parts exist.
 */
export function formatContactAddress(
  contact: Pick<
    ContactLike,
    "address" | "address_unit" | "city" | "region" | "postal_code" | "country_code"
  >,
): string {
  const street = [contact.address_unit?.trim(), contact.address?.trim()]
    .filter((part): part is string => Boolean(part && part.length > 0))
    .join(" ");
  const regionPostal = [contact.region?.trim(), contact.postal_code?.trim()]
    .filter((part): part is string => Boolean(part && part.length > 0))
    .join(" ");
  const cityLine = [contact.city?.trim(), regionPostal]
    .filter((part): part is string => Boolean(part && part.length > 0))
    .join(", ");
  const country =
    contact.country_code && isKnownCountry(contact.country_code)
      ? getCountryLabel(contact.country_code)
      : "";
  return [street, cityLine, country]
    .filter((part): part is string => Boolean(part && part.length > 0))
    .join(" · ");
}

/** Social links as "Instagram @jordan · Website jordan.dev" (legacy text as fallback). */
export function formatContactSocials(
  contact: Pick<ContactLike, "social_links" | "social_handles">,
): string {
  const links = normalizeSocialLinks(contact.social_links);
  if (links.length > 0) {
    return links
      .map((link) => `${getSocialPlatformLabel(link.platform)} ${link.value}`)
      .join(" · ");
  }
  return (contact.social_handles ?? "").trim();
}

export type ContactRelationshipFilter = ContactRelationship | "all";

/** Token AND search across name, relationship label, phone, email, socials, notes. */
export function filterContacts<T extends ContactLike>(
  contacts: T[],
  query: string,
  relationship: ContactRelationshipFilter,
): T[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return contacts.filter((contact) => {
    if (relationship !== "all" && contact.relationship !== relationship) return false;
    if (tokens.length === 0) return true;
    const haystack = [
      contact.full_name,
      getContactRelationshipLabel(contact.relationship),
      contact.phone ?? "",
      contact.email ?? "",
      contact.address ?? "",
      contact.address_unit ?? "",
      contact.city ?? "",
      contact.region ?? "",
      contact.postal_code ?? "",
      contact.country_code && isKnownCountry(contact.country_code)
        ? getCountryLabel(contact.country_code)
        : "",
      contact.social_handles ?? "",
      formatContactSocials(contact),
      contact.notes ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

/** Favorites pinned first, then name A→Z (case-insensitive), then id. */
export function sortContactsForDisplay<T extends ContactLike>(contacts: T[]): T[] {
  return [...contacts].sort((a, b) => {
    if (a.is_favorite !== b.is_favorite) return a.is_favorite ? -1 : 1;
    const nameDiff = a.full_name.localeCompare(b.full_name, "en", { sensitivity: "base" });
    if (nameDiff !== 0) return nameDiff;
    return a.id.localeCompare(b.id);
  });
}

/** Filter + sort for the Contacts list. */
export function selectContacts<T extends ContactLike>(
  contacts: T[],
  query: string,
  relationship: ContactRelationshipFilter,
): T[] {
  return sortContactsForDisplay(filterContacts(contacts, query, relationship));
}

export function countFavoriteContacts(contacts: Pick<ContactLike, "is_favorite">[]): number {
  return contacts.filter((contact) => contact.is_favorite).length;
}

/** Contact counts per relationship plus `all` (drives the filter pills). */
export function countContactsByRelationship(
  contacts: Pick<ContactLike, "relationship">[],
): Record<ContactRelationshipFilter, number> {
  const counts: Record<ContactRelationshipFilter, number> = {
    all: contacts.length,
    family: 0,
    friend: 0,
    landlord: 0,
    emergency: 0,
    service: 0,
    work: 0,
    other: 0,
  };
  for (const contact of contacts) {
    if (isContactRelationship(contact.relationship)) counts[contact.relationship] += 1;
  }
  return counts;
}

/** Two-character initials (falls back to "H") for the contact avatar circle. */
export function getContactInitials(fullName: string | null | undefined): string {
  return getProfileInitials(fullName, null);
}

/** `tel:` link keeping digits and a leading plus (null when no digits). */
export function buildTelHref(phone: string | null | undefined): string | null {
  const trimmed = (phone ?? "").trim();
  if (trimmed.length === 0) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 0) return null;
  const leadingPlus = trimmed.startsWith("+") ? "+" : "";
  return `tel:${leadingPlus}${digits}`;
}

export function buildMailtoHref(email: string | null | undefined): string | null {
  const trimmed = (email ?? "").trim();
  return trimmed.length > 0 ? `mailto:${trimmed}` : null;
}

export function getContactErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) {
      return `Could not save this contact: ${message.trim()}`;
    }
  }
  return "Something went wrong while updating your contacts. Please try again.";
}

