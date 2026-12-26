import {
  normalizeTransportTypes,
  type TransportType,
} from "@/lib/onboardingRules";
import {
  DEFAULT_CURRENCY_CODE,
  DEFAULT_REGION_CODE,
  formatCustomTaxRateInput,
  getDefaultRegionCode,
  getTaxModeDefault,
  hasRegionPresets,
  isKnownRegion,
  normalizeTaxMode,
  parseCustomTaxRateInput,
  resolveRegionPreset,
} from "@/lib/taxPresets";
import {
  DEFAULT_COUNTRY_CODE,
  getCountryLabel,
  normalizeCountryCode,
} from "@/lib/regionalTypes";
import type { CurrencyCode, TaxMode } from "@/types/contracts";

/**
 * Pure rules for Profile (#13): contact/emergency/tax-region draft validation,
 * avatar MIME/size/path helpers, and initials fallback.
 */

export const AVATAR_BUCKET = "avatars";
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const ALLOWED_AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface ProfileDraftInput {
  fullName: string;
  /** Greeting name (v1.6.0, `profiles.preferred_name`) — never overwrites fullName. */
  preferredName: string;
  email: string;
  phone: string;
  /** Required Street address. */
  address: string;
  /** Optional Unit / apartment under the street address. */
  unit: string;
  /** Optional property name (v1.7.0, `profiles.property_name`) — prefills new leases. */
  propertyName: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  /** Country code (v1.9.0) — CA default; drives regional ID/Vault type chips. */
  countryCode: string;
  regionCode: string;
  /** Raw custom tax rate percent input (blank = use the region preset). */
  customTaxRate: string;
  /** Tax mode (v1.11.0) — "exclusive" adds tax on top, "inclusive" extracts it from the price. */
  taxMode: TaxMode;
  cityLabel: string;
  postalCode: string;
}

export interface ProfilePayload {
  full_name: string | null;
  preferred_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  address_unit: string | null;
  property_name: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  country_code: string;
  region_code: string;
  currency_code: CurrencyCode;
  tax_mode: TaxMode;
  /** Derived mirror of `tax_mode` kept for legacy reads (v1.11.0, migration 026). */
  tax_inclusive: boolean;
  custom_tax_rate: number | null;
  city_label: string | null;
  postal_code: string | null;
}

export type ProfileValidationResult =
  | { ok: true; payload: ProfilePayload }
  | { ok: false; error: string };

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isLikelyEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function validateProfileDraft(draft: ProfileDraftInput): ProfileValidationResult {
  const email = trimmedOrNull(draft.email);
  if (email && !isLikelyEmail(email)) {
    return { ok: false, error: "Enter a valid email address, or leave it blank." };
  }
  const preferredName = trimmedOrNull(draft.preferredName);
  if (preferredName && preferredName.length > 60) {
    return { ok: false, error: "Keep your preferred name under 60 characters." };
  }

  const emergencyContactName = trimmedOrNull(draft.emergencyContactName);
  const emergencyContactPhone = trimmedOrNull(draft.emergencyContactPhone);
  if ((emergencyContactName && !emergencyContactPhone) || (!emergencyContactName && emergencyContactPhone)) {
    return {
      ok: false,
      error: "Enter both a name and phone for your emergency contact, or leave both blank.",
    };
  }

  const street = trimmedOrNull(draft.address);
  if (!street) {
    return { ok: false, error: "Street address is required." };
  }

  const propertyName = trimmedOrNull(draft.propertyName);
  if (propertyName && propertyName.length > 80) {
    return { ok: false, error: "Keep the property name under 80 characters." };
  }

  const countryCode = normalizeCountryCode(draft.countryCode);
  let regionCode: string;
  if (countryCode === DEFAULT_COUNTRY_CODE) {
    regionCode = draft.regionCode.trim().toUpperCase() || DEFAULT_REGION_CODE;
    if (!isKnownRegion(countryCode, regionCode)) {
      return { ok: false, error: "Choose a valid province or territory." };
    }
  } else {
    // v1.11.0: countries with preset regions (US states, UK VAT tiers) must
    // resolve to a known code/label; national-rate countries default to their
    // single row; unlisted countries stay free text (0% + custom rate).
    const typed = draft.regionCode.trim();
    const resolved = resolveRegionPreset(countryCode, typed);
    if (resolved) {
      regionCode = resolved.code;
    } else if (hasRegionPresets(countryCode)) {
      return {
        ok: false,
        error: `Choose a valid region for ${getCountryLabel(countryCode)}.`,
      };
    } else {
      regionCode = (typed || getDefaultRegionCode(countryCode)).toUpperCase();
      if (regionCode.length > 40) {
        return { ok: false, error: "Keep your region or state under 40 characters." };
      }
    }
  }
  const customRateResult = parseCustomTaxRateInput(draft.customTaxRate);
  if (!customRateResult.ok) {
    return { ok: false, error: customRateResult.error };
  }
  const taxMode: TaxMode = normalizeTaxMode(draft.taxMode) ?? getTaxModeDefault(countryCode);

  const postalCode = trimmedOrNull(draft.postalCode);
  if (postalCode && !/^[A-Za-z0-9][A-Za-z0-9 -]{1,10}$/.test(postalCode)) {
    return { ok: false, error: "Enter a valid postal code, or leave it blank." };
  }

  return {
    ok: true,
    payload: {
      full_name: trimmedOrNull(draft.fullName),
      preferred_name: preferredName,
      email,
      phone: trimmedOrNull(draft.phone),
      address: street,
      address_unit: trimmedOrNull(draft.unit),
      property_name: propertyName,
      emergency_contact_name: emergencyContactName,
      emergency_contact_phone: emergencyContactPhone,
      country_code: countryCode,
      region_code: regionCode,
      currency_code: DEFAULT_CURRENCY_CODE,
      tax_mode: taxMode,
      tax_inclusive: taxMode === "inclusive",
      custom_tax_rate: customRateResult.rate,
      city_label: trimmedOrNull(draft.cityLabel),
      postal_code: postalCode,
    },
  };
}

export interface ProfileLikeForDraft {
  full_name: string | null;
  preferred_name?: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  address_unit?: string | null;
  property_name?: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  country_code?: string | null;
  region_code?: string | null;
  custom_tax_rate?: number | null;
  tax_inclusive?: boolean | null;
  tax_mode?: string | null;
  city_label?: string | null;
  postal_code?: string | null;
}

/** Build the editable Profile draft from a row (falling back to the auth email). */
export function buildProfileDraft(
  row: ProfileLikeForDraft | null,
  fallbackEmail: string | null = null,
): ProfileDraftInput {
  return {
    fullName: row?.full_name ?? "",
    preferredName: row?.preferred_name ?? "",
    email: row?.email ?? fallbackEmail ?? "",
    phone: row?.phone ?? "",
    address: row?.address ?? "",
    unit: row?.address_unit ?? "",
    propertyName: row?.property_name ?? "",
    emergencyContactName: row?.emergency_contact_name ?? "",
    emergencyContactPhone: row?.emergency_contact_phone ?? "",
    countryCode: row?.country_code ?? DEFAULT_COUNTRY_CODE,
    regionCode: row?.region_code ?? DEFAULT_REGION_CODE,
    customTaxRate: formatCustomTaxRateInput(row?.custom_tax_rate ?? null),
    taxMode: normalizeTaxMode(row?.tax_mode) ?? (row?.tax_inclusive ? "inclusive" : "exclusive"),
    cityLabel: row?.city_label ?? "",
    postalCode: row?.postal_code ?? "",
  };
}

// ------------------------------------------------------------------
// Vehicles & transport setting (v1.3.1) — profiles.has_transport / transport_types
// ------------------------------------------------------------------

export interface TransportSettingsPayload {
  has_transport: boolean;
  transport_types: TransportType[];
}

/**
 * Build the `profiles` transport patch: turning transport off clears the
 * stored types; turning it on keeps only known types (order-normalized).
 */
export function buildTransportSettingsPayload(
  hasTransport: boolean,
  transportTypes: string[] | null | undefined,
): TransportSettingsPayload {
  const enabled = Boolean(hasTransport);
  return {
    has_transport: enabled,
    transport_types: enabled ? normalizeTransportTypes(transportTypes) : [],
  };
}

/** File extension for an allowed avatar image MIME type (null when unsupported). */
export function getAvatarExtension(mimeType: string | null | undefined): string | null {
  if (!mimeType) return null;
  const normalized = mimeType.trim().toLowerCase();
  if (normalized === "image/jpeg" || normalized === "image/jpg") return "jpg";
  if (normalized === "image/png") return "png";
  if (normalized === "image/webp") return "webp";
  return null;
}

export function validateAvatarFile(file: {
  mimeType?: string | null;
  size?: number | null;
}): { ok: true } | { ok: false; error: string } {
  if (!getAvatarExtension(file.mimeType)) {
    return { ok: false, error: "Choose a JPG, PNG, or WebP image." };
  }
  if (file.size != null && file.size <= 0) {
    return { ok: false, error: "The selected image is empty." };
  }
  if (file.size != null && file.size > AVATAR_MAX_BYTES) {
    return { ok: false, error: "Choose an image smaller than 5 MB." };
  }
  return { ok: true };
}

/** Owner-folder Storage path (`<userId>/avatar-<timestamp>.<ext>`) matching RLS. */
export function buildAvatarStoragePath(
  userId: string,
  mimeType: string | null | undefined,
  now: Date = new Date(),
): string {
  const owner = userId.trim();
  if (owner.length === 0) throw new Error("A signed-in user is required to upload an avatar.");
  const extension = getAvatarExtension(mimeType);
  if (!extension) throw new Error("Choose a JPG, PNG, or WebP image.");
  return `${owner}/avatar-${now.getTime()}.${extension}`;
}

/** Whether a stored `avatar_url` is a legacy external URL rather than a Storage path. */
export function isExternalAvatarUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

/** Two-character initials fallback for the avatar circle. */
export function getProfileInitials(name: string | null | undefined, email: string | null | undefined): string {
  const trimmedName = (name ?? "").trim();
  if (trimmedName.length > 0) {
    const parts = trimmedName.split(/\s+/).filter((part) => part.length > 0);
    if (parts.length >= 2) {
      return `${parts[0]![0]!.toUpperCase()}${parts[1]![0]!.toUpperCase()}`;
    }
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  const trimmedEmail = (email ?? "").trim();
  return trimmedEmail.length > 0 ? trimmedEmail.slice(0, 2).toUpperCase() : "H";
}
