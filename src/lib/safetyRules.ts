import type { EmergencyContact } from "@/types/contracts";

/**
 * Pure Safety & ICE Card rules (#6): emergency-contact normalization, profile
 * default-contact prefill, draft validation, and offline print/PDF HTML.
 * Zero runtime dependencies (type-only imports).
 */

export interface SafetyCardLike {
  blood_type: string | null;
  allergies: string | null;
  medical_conditions: string | null;
  medications: string | null;
  emergency_contacts: EmergencyContact[];
  pet_care_notes: string | null;
  entry_notes: string | null;
}

export interface SafetyProfileLike {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
}

export interface SafetyCardDraft {
  bloodType: string;
  allergies: string;
  medicalConditions: string;
  medications: string;
  contacts: EmergencyContact[];
  petCareNotes: string;
  entryNotes: string;
}

export interface SafetyCardPayload {
  blood_type: string | null;
  allergies: string | null;
  medical_conditions: string | null;
  medications: string | null;
  emergency_contacts: EmergencyContact[];
  pet_care_notes: string | null;
  entry_notes: string | null;
}

export type SafetyDraftResult =
  | { ok: true; payload: SafetyCardPayload; primaryContact: EmergencyContact | null }
  | { ok: false; error: string };

export function emptySafetyCard(): SafetyCardLike {
  return {
    blood_type: null,
    allergies: null,
    medical_conditions: null,
    medications: null,
    emergency_contacts: [],
    pet_care_notes: null,
    entry_notes: null,
  };
}

export function getPrimaryContact(contacts: EmergencyContact[]): EmergencyContact | null {
  if (contacts.length === 0) return null;
  return contacts.find((contact) => contact.is_primary) ?? contacts[0] ?? null;
}

/**
 * Trim fields, drop empty contacts, keep exactly one primary (first flagged,
 * otherwise promote the first contact), and place the primary first.
 */
export function normalizeEmergencyContacts(contacts: EmergencyContact[]): EmergencyContact[] {
  const cleaned: EmergencyContact[] = [];

  for (const contact of contacts) {
    const name = (contact.name ?? "").trim();
    const relationship = (contact.relationship ?? "").trim();
    const phone = (contact.phone ?? "").trim();
    if (name.length === 0 && relationship.length === 0 && phone.length === 0) continue;

    cleaned.push({
      name,
      relationship: relationship.length > 0 ? relationship : null,
      phone,
      is_primary: contact.is_primary === true,
    });
  }

  if (cleaned.length === 0) return [];

  const flaggedIndex = cleaned.findIndex((contact) => contact.is_primary);
  const primaryIndex = flaggedIndex >= 0 ? flaggedIndex : 0;
  const primary = cleaned[primaryIndex];
  if (!primary) return [];

  return [
    { ...primary, is_primary: true },
    ...cleaned
      .filter((_, index) => index !== primaryIndex)
      .map((contact) => ({ ...contact, is_primary: false })),
  ];
}

/**
 * When the ICE card has no contacts yet, prefill a primary contact from the
 * profile's default emergency contact (`profiles.emergency_contact_name/phone`).
 */
export function applyProfileDefaultContact(
  card: SafetyCardLike,
  profile: Pick<SafetyProfileLike, "emergency_contact_name" | "emergency_contact_phone"> | null,
): SafetyCardLike {
  if (card.emergency_contacts.length > 0 || !profile) return card;

  const name = (profile.emergency_contact_name ?? "").trim();
  const phone = (profile.emergency_contact_phone ?? "").trim();
  if (name.length === 0 && phone.length === 0) return card;

  return {
    ...card,
    emergency_contacts: [{ name, relationship: null, phone, is_primary: true }],
  };
}

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Validate + normalize a Safety & ICE Card draft for saving. Non-empty
 * contacts must have both a name and a phone; empty rows are dropped.
 */
export function validateSafetyCardDraft(draft: SafetyCardDraft): SafetyDraftResult {
  const cleanedContacts: EmergencyContact[] = [];

  for (const contact of draft.contacts) {
    const name = contact.name.trim();
    const relationship = (contact.relationship ?? "").trim();
    const phone = contact.phone.trim();
    if (name.length === 0 && relationship.length === 0 && phone.length === 0) continue;

    if (name.length === 0 || phone.length === 0) {
      return { ok: false, error: "Each emergency contact needs a name and phone." };
    }

    cleanedContacts.push({
      name,
      relationship: relationship.length > 0 ? relationship : null,
      phone,
      is_primary: contact.is_primary === true,
    });
  }

  const contacts = normalizeEmergencyContacts(cleanedContacts);
  const payload: SafetyCardPayload = {
    blood_type: trimmedOrNull(draft.bloodType),
    allergies: trimmedOrNull(draft.allergies),
    medical_conditions: trimmedOrNull(draft.medicalConditions),
    medications: trimmedOrNull(draft.medications),
    emergency_contacts: contacts,
    pet_care_notes: trimmedOrNull(draft.petCareNotes),
    entry_notes: trimmedOrNull(draft.entryNotes),
  };

  return { ok: true, payload, primaryContact: getPrimaryContact(contacts) };
}

// ------------------------------------------------------------------
// v1.10.0 (Batch 4): Safety & ICE calm summary + quick-call helpers
// ------------------------------------------------------------------

/** Clean a phone number for display / dialing (keeps a leading +, digits only). */
export function normalizePhoneForLink(phone: string | null | undefined): string | null {
  const raw = (phone ?? "").trim();
  if (raw.length === 0) return null;
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length < 3) return null;
  const plus = raw.startsWith("+") ? "+" : "";
  return `${plus}${digits}`;
}

/** `tel:` deep link for a phone number (null when the number has too few digits). */
export function buildPhoneLink(phone: string | null | undefined): string | null {
  const cleaned = normalizePhoneForLink(phone);
  return cleaned ? `tel:${cleaned}` : null;
}

/** `sms:` deep link for a phone number (null when the number has too few digits). */
export function buildTextLink(phone: string | null | undefined): string | null {
  const cleaned = normalizePhoneForLink(phone);
  return cleaned ? `sms:${cleaned}` : null;
}

export interface SafetyMedicalRow {
  key: "bloodType" | "allergies" | "medicalConditions" | "medications";
  label: string;
  value: string | null;
}

/** Ordered medical rows for the calm summary view (blank values become null). */
export function getSafetyMedicalRows(card: SafetyCardLike): SafetyMedicalRow[] {
  const clean = (value: string | null | undefined): string | null => {
    const trimmed = (value ?? "").trim();
    return trimmed.length > 0 ? trimmed : null;
  };
  return [
    { key: "bloodType", label: "Blood type", value: clean(card.blood_type) },
    { key: "allergies", label: "Allergies", value: clean(card.allergies) },
    { key: "medicalConditions", label: "Conditions", value: clean(card.medical_conditions) },
    { key: "medications", label: "Medications", value: clean(card.medications) },
  ];
}

/** True when at least one medical field is filled in. */
export function hasMedicalDetails(card: SafetyCardLike): boolean {
  return getSafetyMedicalRows(card).some((row) => row.value !== null);
}

/** Emergency contacts with exactly one primary, primary first (summary order). */
export function getEmergencyContactsForDisplay(
  contacts: EmergencyContact[],
): EmergencyContact[] {
  return normalizeEmergencyContacts(contacts);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatGeneratedAt(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function renderValue(value: string | null): string {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0
    ? escapeHtml(trimmed)
    : `<span class="muted">Not provided</span>`;
}

function renderRow(label: string, value: string | null): string {
  return `<div class="row"><div class="label">${escapeHtml(label)}</div><div class="value">${renderValue(value)}</div></div>`;
}

export interface BuildIceCardHtmlInput {
  card: SafetyCardPayload | SafetyCardLike;
  profile: SafetyProfileLike | null;
  generatedAt?: Date;
  /** Show the Pet care section (from `home_profile.has_pets`). Defaults to false. */
  hasPets?: boolean;
}

/**
 * Self-contained print HTML for the offline Safety & ICE Card PDF export.
 * The Pet care section is only rendered when `hasPets` is true, even if
 * `pet_care_notes` has stored text.
 */
export function buildIceCardHtml({
  card,
  profile,
  generatedAt = new Date(),
  hasPets = false,
}: BuildIceCardHtmlInput): string {
  const contacts = normalizeEmergencyContacts(card.emergency_contacts);

  const contactsHtml =
    contacts.length === 0
      ? `<p class="muted">No emergency contacts saved.</p>`
      : contacts
          .map((contact) => {
            const metaParts = [contact.relationship, contact.phone]
              .filter((part): part is string => Boolean(part && part.length > 0))
              .map(escapeHtml)
              .join(" · ");
            const primaryBadge = contact.is_primary
              ? ` <span class="primary">PRIMARY</span>`
              : "";
            return `<div class="contact"><div class="contact-name">${escapeHtml(contact.name)}${primaryBadge}</div><div class="contact-meta">${metaParts}</div></div>`;
          })
          .join("");

  const memberRows = profile
    ? [
        profile.full_name ? renderRow("Name", profile.full_name) : "",
        profile.phone ? renderRow("Phone", profile.phone) : "",
        profile.email ? renderRow("Email", profile.email) : "",
        profile.address ? renderRow("Address", profile.address) : "",
      ]
        .filter((row) => row.length > 0)
        .join("")
    : "";
  const memberSection =
    memberRows.length > 0
      ? `<section><h2>Household member</h2>${memberRows}</section>`
      : "";

  const petCareSection = hasPets
    ? `<section>
    <h2>Pet care</h2>
    ${renderRow("Pet care notes", card.pet_care_notes)}
  </section>`
    : "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Safety &amp; ICE Card</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0F172A; margin: 32px; line-height: 1.45; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; margin: 22px 0 8px; border-bottom: 1px solid #E2E8F0; padding-bottom: 4px; }
  .generated { font-size: 11px; color: #475569; margin: 0 0 18px; }
  .row { display: flex; gap: 12px; padding: 4px 0; }
  .label { width: 160px; font-size: 12px; color: #475569; font-weight: 600; }
  .value { flex: 1; font-size: 13px; white-space: pre-wrap; }
  .muted { color: #64748B; font-size: 12px; }
  .contact { border: 1px solid #E2E8F0; border-radius: 8px; padding: 8px 10px; margin-bottom: 8px; }
  .contact-name { font-size: 13px; font-weight: 600; }
  .contact-meta { font-size: 12px; color: #475569; margin-top: 2px; }
  .primary { font-size: 9px; color: #2563EB; border: 1px solid #2563EB; border-radius: 999px; padding: 1px 6px; margin-left: 6px; vertical-align: middle; }
  section { page-break-inside: avoid; }
  .footer { margin-top: 24px; font-size: 10px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 8px; }
</style>
</head>
<body>
  <h1>Safety &amp; ICE Card</h1>
  <p class="generated">Generated ${escapeHtml(formatGeneratedAt(generatedAt))} · Keepwell OS — Solo OS</p>
  ${memberSection}
  <section>
    <h2>Medical</h2>
    ${renderRow("Blood type", card.blood_type)}
    ${renderRow("Allergies", card.allergies)}
    ${renderRow("Medical conditions", card.medical_conditions)}
    ${renderRow("Medications", card.medications)}
  </section>
  <section>
    <h2>Emergency contacts</h2>
    ${contactsHtml}
  </section>
  ${petCareSection}
  <section>
    <h2>Entry notes</h2>
    ${renderRow("Entry notes", card.entry_notes)}
  </section>
  <p class="footer">In an emergency, call local emergency services first. Keep this card with your important documents.</p>
</body>
</html>`;
}
