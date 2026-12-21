import { getProfileInitials, isLikelyEmail } from "@/lib/profileRules";
import type { ContactRelationship, IsoTimestamp } from "@/types/contracts";

/**
 * Pure contact book rules (v1.4): relationship options, draft validation,
 * search + relationship filtering, favorites-first sorting, initials, and
 * tel:/mailto: link builders. Zero runtime dependencies beyond pure helpers.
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

export interface ContactLike {
  id: string;
  full_name: string;
  relationship: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  social_handles: string | null;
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
  address: string;
  socialHandles: string;
  notes: string;
  isFavorite: boolean;
}

export interface ContactPayload {
  full_name: string;
  relationship: ContactRelationship;
  phone: string | null;
  email: string | null;
  address: string | null;
  social_handles: string | null;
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
      socialHandles: "",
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
    socialHandles: contact.social_handles ?? "",
    notes: contact.notes ?? "",
    isFavorite: contact.is_favorite,
  };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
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

  return {
    ok: true,
    payload: {
      full_name: fullName,
      relationship: draft.relationship,
      phone,
      email,
      address: blankToNull(draft.address),
      social_handles: blankToNull(draft.socialHandles),
      notes: blankToNull(draft.notes),
      is_favorite: Boolean(draft.isFavorite),
    },
  };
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
      contact.social_handles ?? "",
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

