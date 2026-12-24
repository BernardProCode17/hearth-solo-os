import { COUNTRY_OPTIONS, normalizeCountryCode } from "@/lib/regionalTypes";
import type { ContactRelationship, ContactSocialLink } from "@/types/contracts";

/**
 * Pure contact-import rules (v1.9.0, Batch 3): `.vcf` (vCard 2.1/3.0/4.0)
 * parsing, mapping a phone contact into an import candidate, and duplicate
 * detection against the saved contact book. Zero runtime dependencies so the
 * logic can be executed directly with Node.
 */

export type ContactImportSource = "phone" | "file";

export interface ContactImportCandidate {
  /** Stable id for list selection keys. */
  key: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  addressUnit: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  countryCode: string | null;
  socialLinks: ContactSocialLink[];
  notes: string | null;
  source: ContactImportSource;
  /** True when a saved contact already has this name + phone/email (or phone/email). */
  duplicate: boolean;
}

const VCARD_PLATFORMS: { match: RegExp; platform: string }[] = [
  { match: /instagram/, platform: "instagram" },
  { match: /facebook/, platform: "facebook" },
  { match: /twitter|\/x\b|(^|[^a-z])x\.com/, platform: "x" },
  { match: /linkedin/, platform: "linkedin" },
  { match: /tiktok/, platform: "tiktok" },
];

function unescapeVCardValue(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function splitVCardList(value: string): string[] {
  // Commas separate values unless escaped (\,).
  return value
    .split(/(?<!\\),/)
    .map((part) => unescapeVCardValue(part).trim())
    .filter((part) => part.length > 0);
}

function countryCodeFromName(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const byLabel = COUNTRY_OPTIONS.find(
    (option) => option.label.toLowerCase() === trimmed.toLowerCase(),
  );
  if (byLabel) return byLabel.value;
  const upper = trimmed.toUpperCase();
  if (upper.length === 2 || upper.length === 3) {
    const normalized = normalizeCountryCode(upper);
    return COUNTRY_OPTIONS.some((option) => option.value === normalized) ? normalized : null;
  }
  return null;
}

function platformForSocial(rawParams: string, value: string): string {
  const haystack = `${rawParams} ${value}`.toLowerCase();
  const match = VCARD_PLATFORMS.find((entry) => entry.match.test(haystack));
  return match ? match.platform : "website";
}

interface VCardAccumulator {
  fullName: string;
  structuredName: string;
  org: string;
  phones: string[];
  emails: string[];
  addresses: string[];
  urls: string[];
  socials: { platform: string; value: string }[];
  notes: string[];
}

function emptyAccumulator(): VCardAccumulator {
  return {
    fullName: "",
    structuredName: "",
    org: "",
    phones: [],
    emails: [],
    addresses: [],
    urls: [],
    socials: [],
    notes: [],
  };
}

function structuredNameFromN(value: string): string {
  const [family = "", given = "", middle = ""] = value
    .split(";")
    .map((part) => unescapeVCardValue(part).trim());
  return [given, middle, family].filter((part) => part.length > 0).join(" ");
}

function applyAdr(acc: VCardAccumulator, value: string): void {
  // ADR: PO Box;Extended;Street;City;Region;Postal;Country
  const parts = value.split(";").map((part) => unescapeVCardValue(part).trim());
  if (parts.length === 0) return;
  acc.addresses.push(parts.join("|"));
}

function finalizeAccumulator(
  acc: VCardAccumulator,
  index: number,
  source: ContactImportSource,
): ContactImportCandidate | null {
  const fullName =
    acc.fullName.trim() ||
    acc.structuredName.trim() ||
    acc.org.trim() ||
    acc.emails[0]?.trim() ||
    acc.phones[0]?.trim() ||
    "";
  if (fullName.length === 0) return null;

  let address: string | null = null;
  let addressUnit: string | null = null;
  let city: string | null = null;
  let region: string | null = null;
  let postalCode: string | null = null;
  let countryCode: string | null = null;
  for (const raw of acc.addresses) {
    const parts = raw.split("|");
    if (parts.length < 5) {
      if (!address && raw.trim().length > 0) address = raw.trim();
      continue;
    }
    const [poBox, extended, street, cityPart, regionPart, postalPart, countryPart] = parts;
    address = street || poBox || null;
    addressUnit = extended || null;
    city = cityPart || null;
    region = regionPart || null;
    postalCode = postalPart || null;
    countryCode = countryCodeFromName(countryPart ?? "");
    break;
  }

  const socialLinks: ContactSocialLink[] = [
    ...acc.socials,
    ...acc.urls.map((value) => ({ platform: "website", value })),
  ]
    .filter((entry) => entry.value.trim().length > 0)
    .slice(0, 8)
    .map((entry, linkIndex) => ({
      id: `imp-${index}-${linkIndex}`,
      platform: entry.platform,
      value: entry.value.trim(),
    }));

  const notes = acc.notes
    .map((note) => note.trim())
    .filter((note) => note.length > 0)
    .join("\n");

  return {
    key: `imp-${index}-${fullName.toLowerCase().replace(/\s+/g, "-")}`,
    fullName,
    phone: acc.phones[0]?.trim() || null,
    email: acc.emails[0]?.trim() || null,
    address,
    addressUnit,
    city,
    region,
    postalCode,
    countryCode,
    socialLinks,
    notes: notes.length > 0 ? notes : null,
    source,
    duplicate: false,
  };
}


/** Minimal UTF-8 decoder (Hermes has no TextDecoder): BOM-aware, lenient. */
export function decodeVCardBytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const at = (index: number): number => bytes[index] ?? 0;
  let out = "";
  let i = 0;
  if (bytes.length >= 3 && at(0) === 0xef && at(1) === 0xbb && at(2) === 0xbf) i = 3;
  while (i < bytes.length) {
    const b0 = at(i);
    i += 1;
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
      continue;
    }
    let codePoint = 0xfffd;
    if (b0 >= 0xc2 && b0 <= 0xdf && i < bytes.length) {
      codePoint = ((b0 & 0x1f) << 6) | (at(i) & 0x3f);
      i += 1;
    } else if (b0 >= 0xe0 && b0 <= 0xef && i + 1 < bytes.length) {
      codePoint = ((b0 & 0x0f) << 12) | ((at(i) & 0x3f) << 6) | (at(i + 1) & 0x3f);
      i += 2;
    } else if (b0 >= 0xf0 && b0 <= 0xf4 && i + 2 < bytes.length) {
      codePoint =
        ((b0 & 0x07) << 18) | ((at(i) & 0x3f) << 12) | ((at(i + 1) & 0x3f) << 6) | (at(i + 2) & 0x3f);
      i += 3;
    }
    out += String.fromCodePoint(codePoint);
  }
  return out;
}

/** Parse a `.vcf` file (one or many vCards) into import candidates. */
export function parseVCards(text: string): ContactImportCandidate[] {
  const candidates: ContactImportCandidate[] = [];
  const rawLines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const lines: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length > 0) {
      lines[lines.length - 1] = `${lines[lines.length - 1]}${line.slice(1)}`;
    } else {
      lines.push(line);
    }
  }

  let acc: VCardAccumulator | null = null;
  for (const line of lines) {
    const upper = line.trim().toUpperCase();
    if (upper === "BEGIN:VCARD") {
      acc = emptyAccumulator();
      continue;
    }
    if (upper === "END:VCARD") {
      if (acc) {
        const candidate = finalizeAccumulator(acc, candidates.length + 1, "file");
        if (candidate) candidates.push(candidate);
      }
      acc = null;
      continue;
    }
    if (!acc) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const keyPart = line.slice(0, colon);
    const value = line.slice(colon + 1);
    const key = (keyPart.split(";")[0] ?? "").trim().toUpperCase();
    const params = keyPart.toUpperCase();

    switch (key) {
      case "FN":
        acc.fullName = unescapeVCardValue(value).trim();
        break;
      case "N":
        acc.structuredName = structuredNameFromN(value);
        break;
      case "ORG":
        acc.org = (unescapeVCardValue(value).split(";")[0] ?? "").trim();
        break;
      case "TEL":
        for (const phone of splitVCardList(value)) acc.phones.push(phone);
        break;
      case "EMAIL":
        for (const email of splitVCardList(value)) acc.emails.push(email);
        break;
      case "ADR":
        applyAdr(acc, value);
        break;
      case "URL":
        for (const url of splitVCardList(value)) acc.urls.push(url);
        break;
      case "X-SOCIALPROFILE":
        for (const social of splitVCardList(value)) {
          acc.socials.push({ platform: platformForSocial(params, social), value: social });
        }
        break;
      case "NOTE":
        acc.notes.push(unescapeVCardValue(value).trim());
        break;
      default:
        break;
    }
  }
  return candidates;
}

/** Map one phone contact into a candidate (expo-contacts `Contact.getAllDetails`). */
export function buildDeviceCandidate(
  contact: {
    id?: string;
    fullName?: string | null;
    phones?: { number?: string | null }[];
    emails?: { address?: string | null }[];
  },
  index: number,
): ContactImportCandidate | null {
  const fullName = (contact.fullName ?? "").trim();
  if (fullName.length === 0) return null;
  const phone = (contact.phones ?? [])
    .map((entry) => (entry.number ?? "").trim())
    .find((value) => value.length > 0);
  const email = (contact.emails ?? [])
    .map((entry) => (entry.address ?? "").trim())
    .find((value) => value.length > 0);
  return {
    key: `phone-${index}-${contact.id ?? fullName.toLowerCase().replace(/\s+/g, "-")}`,
    fullName,
    phone: phone ?? null,
    email: email ?? null,
    address: null,
    addressUnit: null,
    city: null,
    region: null,
    postalCode: null,
    countryCode: null,
    socialLinks: [],
    notes: null,
    source: "phone",
    duplicate: false,
  };
}

function digitsOnly(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

/** Match keys used to spot contacts that are already saved. */
export function getContactMatchKeys(contact: {
  full_name?: string | null;
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
}): string[] {
  const name = (contact.fullName ?? contact.full_name ?? "").trim().toLowerCase();
  const digits = digitsOnly(contact.phone);
  const email = (contact.email ?? "").trim().toLowerCase();
  const keys: string[] = [];
  if (name.length > 0 && digits.length >= 7) keys.push(`name-phone:${name}|${digits}`);
  if (name.length > 0 && email.length > 0) keys.push(`name-email:${name}|${email}`);
  if (digits.length >= 7) keys.push(`phone:${digits}`);
  if (email.length > 0) keys.push(`email:${email}`);
  return keys;
}

/** Flag candidates that already exist in the saved contact book. */
export function markDuplicateCandidates(
  candidates: ContactImportCandidate[],
  existing: Array<{ full_name: string; phone: string | null; email: string | null }>,
): ContactImportCandidate[] {
  const existingKeys = new Set<string>();
  for (const contact of existing) {
    for (const key of getContactMatchKeys(contact)) existingKeys.add(key);
  }
  return candidates.map((candidate) => ({
    ...candidate,
    duplicate: getContactMatchKeys(candidate).some((key) => existingKeys.has(key)),
  }));
}

/** Default relationship for imported contacts. */
export const IMPORTED_CONTACT_RELATIONSHIP: ContactRelationship = "other";

/** Selected candidates that should be created (duplicates are never imported). */
export function selectCandidatesToImport(
  candidates: ContactImportCandidate[],
  selectedKeys: string[],
): ContactImportCandidate[] {
  const selected = new Set(selectedKeys);
  return candidates.filter((candidate) => !candidate.duplicate && selected.has(candidate.key));
}

