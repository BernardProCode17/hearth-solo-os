import {
  getContactInitials,
  getContactRelationshipLabel,
  type ContactLike,
} from "@/lib/contactRules";

/**
 * Pure rules for the Maintenance contact picker (v1.5.2): turns saved in-app
 * Contacts into pickable landlord / maintenance contact options (only contacts
 * with an email or phone), ordered landlord -> emergency -> service -> work ->
 * family -> friend -> other, then favorites, then name. Zero runtime deps.
 */

export interface MaintenanceContactOption {
  id: string;
  fullName: string;
  initials: string;
  relationshipLabel: string;
  phone: string | null;
  email: string | null;
  isFavorite: boolean;
}

const RELATIONSHIP_PRIORITY: Record<string, number> = {
  landlord: 0,
  emergency: 1,
  service: 2,
  work: 3,
  family: 4,
  friend: 5,
  other: 6,
};

export function pickMaintenanceContacts(contacts: ContactLike[]): MaintenanceContactOption[] {
  const rows: (MaintenanceContactOption & { relationship: string })[] = [];

  for (const contact of contacts) {
    const fullName = (contact.full_name ?? "").trim();
    const email = (contact.email ?? "").trim();
    const phone = (contact.phone ?? "").trim();
    if (fullName.length === 0) continue;
    if (email.length === 0 && phone.length === 0) continue;
    rows.push({
      id: contact.id,
      fullName,
      initials: getContactInitials(fullName),
      relationship: contact.relationship || "other",
      relationshipLabel: getContactRelationshipLabel(contact.relationship),
      phone: phone.length > 0 ? phone : null,
      email: email.length > 0 ? email : null,
      isFavorite: Boolean(contact.is_favorite),
    });
  }

  rows.sort((a, b) => {
    const priorityDiff =
      (RELATIONSHIP_PRIORITY[a.relationship] ?? 6) - (RELATIONSHIP_PRIORITY[b.relationship] ?? 6);
    if (priorityDiff !== 0) return priorityDiff;
    if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
    return a.fullName.localeCompare(b.fullName, "en", { sensitivity: "base" });
  });

  return rows.map((row) => ({
    id: row.id,
    fullName: row.fullName,
    initials: row.initials,
    relationshipLabel: row.relationshipLabel,
    phone: row.phone,
    email: row.email,
    isFavorite: row.isFavorite,
  }));
}

/** One-line contact summary for the picker rows (drops empty parts). */
export function formatMaintenanceContactMeta(option: {
  relationshipLabel?: string | null;
  phone?: string | null;
  email?: string | null;
}): string {
  return [option.relationshipLabel, option.phone, option.email]
    .map((part) => (part ?? "").trim())
    .filter((part) => part.length > 0)
    .join(" \u00b7 ");
}
