import { formatCAD } from "@/lib/formatCAD";
import {
  getMaintenanceCategoryLabel,
  getMaintenancePriorityLabel,
  getMaintenanceStatusLabel,
  type MaintenancePayload,
} from "@/lib/renterCareRules";

/**
 * Pure rules for the "Send request by email" maintenance action (v1.5.1):
 * recipient resolution (saved Lease landlord email first, then an email typed
 * into the landlord contact field), subject/body formatting with every form
 * detail, attachment filenames, and the plain-language status copy shown back
 * in the form. Zero runtime dependencies so it can be executed with Node.
 */

export type MaintenanceEmailStatus = "sent" | "saved" | "cancelled" | "undetermined";

export interface MaintenanceEmailContent {
  recipients: string[];
  subject: string;
  body: string;
}

export interface MaintenanceEmailRecipientInput {
  /** Email of a contact explicitly picked from the in-app Contacts list. */
  selectedContactEmail?: string | null;
  /** Landlord email saved on the active Lease profile, if any. */
  leaseLandlordEmail?: string | null;
  /** Free-text landlord contact typed on the maintenance request. */
  landlordContact?: string | null;
}

export interface MaintenanceEmailContext extends MaintenanceEmailRecipientInput {
  propertyLabel?: string | null;
  landlordName?: string | null;
  senderName?: string | null;
  senderEmail?: string | null;
  senderPhone?: string | null;
  /** Number of photos that will be attached (defaults to payload.photo_paths). */
  photoCount?: number;
}

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;
const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function trimmedOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** First email address found in a free-text string (null when none). */
export function extractEmailAddress(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = EMAIL_PATTERN.exec(value);
  if (!match) return null;
  return match[0].replace(/[.,;]+$/, "");
}

/** Recipient for a maintenance email: picked contact, then Lease email, then contact text. */
export function resolveMaintenanceRecipient(input: MaintenanceEmailRecipientInput): string | null {
  const selectedEmail = extractEmailAddress(input.selectedContactEmail ?? null);
  if (selectedEmail) return selectedEmail;
  const leaseEmail = trimmedOrNull(input.leaseLandlordEmail);
  if (leaseEmail) {
    const extracted = extractEmailAddress(leaseEmail);
    if (extracted) return extracted;
  }
  return extractEmailAddress(input.landlordContact ?? null);
}

/** YYYY-MM-DD -> "Dec 20, 2026" (null when empty/invalid). */
export function formatMaintenanceEmailDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const monthLabel = MONTH_LABELS[month - 1];
  if (!monthLabel || day < 1 || day > 31) return null;
  return `${monthLabel} ${day}, ${year}`;
}

/** "Name \u00b7 phone \u00b7 email" text stored in maintenance_requests.landlord_contact. */
export function buildMaintenanceContactText(input: {
  name?: string | null;
  phone?: string | null;
  email?: string | null;
}): string {
  return [input.name, input.phone, input.email]
    .map((part) => (part ?? "").trim())
    .filter((part) => part.length > 0)
    .join(" \u00b7 ");
}

export function buildMaintenanceEmailSubject(
  payload: Pick<MaintenancePayload, "title">,
  propertyLabel?: string | null,
): string {
  const title = payload.title.trim() || "Maintenance request";
  const property = trimmedOrNull(propertyLabel);
  return property
    ? `Maintenance request: ${title} (${property})`
    : `Maintenance request: ${title}`;
}

/** Plain-text request body with every filled-in form detail. */
export function buildMaintenanceEmailBody(
  payload: MaintenancePayload,
  context: MaintenanceEmailContext = {},
): string {
  const property = trimmedOrNull(context.propertyLabel);
  const landlordName = trimmedOrNull(context.landlordName);
  const senderName = trimmedOrNull(context.senderName);
  const senderEmail = trimmedOrNull(context.senderEmail);
  const senderPhone = trimmedOrNull(context.senderPhone);
  const photoCount =
    typeof context.photoCount === "number" ? context.photoCount : payload.photo_paths.length;

  const lines: string[] = [];
  lines.push(`Hello ${landlordName ?? "there"},`);
  lines.push("");
  lines.push(
    property
      ? `I would like to report a maintenance request for ${property}.`
      : "I would like to report a maintenance request.",
  );
  lines.push("");
  lines.push(`Title: ${payload.title}`);
  lines.push(`Category: ${getMaintenanceCategoryLabel(payload.category)}`);
  lines.push(`Priority: ${getMaintenancePriorityLabel(payload.priority)}`);
  lines.push(`Status: ${getMaintenanceStatusLabel(payload.status)}`);
  if (payload.location_room) lines.push(`Room / location: ${payload.location_room}`);
  if (payload.description) lines.push(`Description: ${payload.description}`);
  if (payload.landlord_contact) lines.push(`Landlord contact: ${payload.landlord_contact}`);

  const submitted = formatMaintenanceEmailDate(payload.submitted_date);
  const scheduled = formatMaintenanceEmailDate(payload.scheduled_date);
  const resolved = formatMaintenanceEmailDate(payload.resolved_date);
  if (submitted) lines.push(`Submitted: ${submitted}`);
  if (scheduled) lines.push(`Scheduled visit: ${scheduled}`);
  if (resolved) lines.push(`Resolved: ${resolved}`);
  if (payload.cost_estimate !== null) {
    lines.push(`Cost estimate: ${formatCAD(payload.cost_estimate)}`);
  }
  lines.push(
    photoCount > 0 ? `Photos: ${photoCount} attached` : "Photos: none attached",
  );
  lines.push("");
  lines.push("Thanks,");
  if (senderName) lines.push(senderName);
  const contactBits = [senderEmail, senderPhone].filter((bit): bit is string => Boolean(bit));
  if (contactBits.length > 0) lines.push(contactBits.join(" | "));
  lines.push("");
  lines.push("Sent from Hearth - Solo OS");
  return lines.join("\n");
}

/** Full mailto/MailComposer payload for a validated maintenance request. */
export function buildMaintenanceEmail(
  payload: MaintenancePayload,
  context: MaintenanceEmailContext = {},
): MaintenanceEmailContent {
  const recipient = resolveMaintenanceRecipient({
    selectedContactEmail: context.selectedContactEmail ?? null,
    leaseLandlordEmail: context.leaseLandlordEmail,
    landlordContact: context.landlordContact ?? payload.landlord_contact,
  });
  return {
    recipients: recipient ? [recipient] : [],
    subject: buildMaintenanceEmailSubject(payload, context.propertyLabel),
    body: buildMaintenanceEmailBody(payload, context),
  };
}

/** Vault object path -> safe attachment filename (e.g. maintenance-photo-1.jpg). */
export function buildMaintenanceAttachmentName(vaultPath: string, index: number): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(vaultPath.trim());
  const raw = (match?.[1] ?? "jpg").toLowerCase();
  const extension =
    raw === "jpeg" ? "jpg" : raw === "heif" ? "heic" : raw.length > 0 ? raw : "jpg";
  return `maintenance-photo-${index + 1}.${extension}`;
}

/** Copy shown in the form after the mail composer closes. */
export function getMaintenanceEmailStatusNotice(status: MaintenanceEmailStatus): string {
  switch (status) {
    case "sent":
      return "Request handed to your mail app.";
    case "saved":
      return "Saved as a draft in your mail app.";
    case "cancelled":
      return "Email cancelled - nothing was sent.";
    default:
      return "Opened your mail app with the request filled in.";
  }
}

/** Helpful fallback when the device has no email client configured. */
export function getMaintenanceEmailUnavailableMessage(): string {
  return (
    "No email app is set up on this device. Add a mail account (Mail on iOS, or Gmail/Outlook on Android) and try again. " +
    "Your request is still here, and you can save it with Add request."
  );
}
