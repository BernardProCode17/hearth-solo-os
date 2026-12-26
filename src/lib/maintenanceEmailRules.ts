import { formatCAD } from "@/lib/formatCAD";
import {
  getMaintenanceCategoryLabel,
  getMaintenancePriorityLabel,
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
  /** Filenames of the photos that will actually be attached (optional). */
  photoNames?: string[];
  /** Street address from the profile, shown after the property label. */
  propertyAddress?: string | null;
  /** Unit / apartment (profiles.address_unit) — rendered as "Unit …". */
  unitLabel?: string | null;
  /** City (profiles.city_label) — the last part of the property line. */
  cityLabel?: string | null;
}

/** Longest plain-text body we hand to a mail app / mailto link (safety cap). */
export const MAX_MAILTO_BODY_LENGTH = 4000;
/** Longest description shown in the email (the full text stays in Keepwell OS). */
export const MAX_EMAIL_DESCRIPTION_LENGTH = 1200;

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;
// v1.10.0: custom, structured maintenance email template.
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

/** "12 Oak St · Unit 3 · Toronto" — deduped property line from lease + profile. */
export function buildPropertyLine(input: {
  propertyLabel?: string | null;
  propertyAddress?: string | null;
  unitLabel?: string | null;
  cityLabel?: string | null;
}): string | null {
  const parts: string[] = [];
  const push = (raw: string | null | undefined) => {
    const value = trimmedOrNull(raw);
    if (!value) return;
    const normalized = value.toLowerCase();
    if (parts.some((part) => part.toLowerCase() === normalized)) return;
    parts.push(value);
  };
  push(input.propertyLabel);
  push(input.propertyAddress);
  const unit = trimmedOrNull(input.unitLabel);
  if (unit) push(/^unit\b/i.test(unit) ? unit : `Unit ${unit}`);
  push(input.cityLabel);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Clean, custom-looking subject: "Maintenance request: <Title> — <Property>"
 * with an "[Urgent] " prefix only for urgent requests.
 */
export function buildMaintenanceEmailSubject(
  payload: Pick<MaintenancePayload, "title" | "priority">,
  propertyLabel?: string | null,
  propertyLine?: string | null,
): string {
  const title = payload.title.trim() || "Maintenance request";
  const property = trimmedOrNull(propertyLine) ?? trimmedOrNull(propertyLabel);
  const prefix = payload.priority === "urgent" ? "[Urgent] " : "";
  return property
    ? `${prefix}Maintenance request: ${title} — ${property}`
    : `${prefix}Maintenance request: ${title}`;
}

const DETAIL_LABEL_WIDTH = 12;

function formatDetailRows(rows: { label: string; value: string }[]): string[] {
  return rows.map((row) => `${row.label.padEnd(DETAIL_LABEL_WIDTH)} ${row.value}`);
}

/**
 * Plain-text request body (v1.10.0 custom template): a short intro, aligned
 * REQUEST DETAILS block, DESCRIPTION, PHOTOS (real attachment filenames when
 * known), CONTACT, and a signature. Optional rows are omitted when empty; very
 * long descriptions are shortened with a pointer back to Keepwell OS.
 */
export function buildMaintenanceEmailBody(
  payload: MaintenancePayload,
  context: MaintenanceEmailContext = {},
): string {
  const propertyLine = buildPropertyLine(context) ?? trimmedOrNull(context.propertyLabel);
  const landlordName = trimmedOrNull(context.landlordName);
  const senderName = trimmedOrNull(context.senderName);
  const senderEmail = trimmedOrNull(context.senderEmail);
  const senderPhone = trimmedOrNull(context.senderPhone);
  const photoNames = (context.photoNames ?? [])
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  const photoCount =
    typeof context.photoCount === "number"
      ? context.photoCount
      : photoNames.length > 0
        ? photoNames.length
        : payload.photo_paths.length;

  const detailRows: { label: string; value: string }[] = [
    { label: "Title", value: payload.title.trim() },
  ];
  if (propertyLine) detailRows.push({ label: "Property", value: propertyLine });
  if (payload.location_room) {
    detailRows.push({ label: "Room", value: payload.location_room.trim() });
  }
  detailRows.push({ label: "Category", value: getMaintenanceCategoryLabel(payload.category) });
  detailRows.push({ label: "Priority", value: getMaintenancePriorityLabel(payload.priority) });
  const submitted = formatMaintenanceEmailDate(payload.submitted_date);
  if (submitted) detailRows.push({ label: "Submitted", value: submitted });
  const scheduled = formatMaintenanceEmailDate(payload.scheduled_date);
  if (scheduled) detailRows.push({ label: "Visit", value: scheduled });
  if (payload.cost_estimate !== null) {
    detailRows.push({ label: "Estimate", value: formatCAD(payload.cost_estimate) });
  }

  const lines: string[] = [];
  lines.push(`Hello ${landlordName ?? "there"},`);
  lines.push("");
  lines.push(
    propertyLine
      ? `I'd like to request a repair for ${propertyLine}. The details are below.`
      : "I'd like to request a repair. The details are below.",
  );
  lines.push("");
  lines.push("REQUEST DETAILS");
  lines.push(...formatDetailRows(detailRows));

  const description = (payload.description ?? "").trim();
  if (description.length > 0) {
    lines.push("");
    lines.push("DESCRIPTION");
    lines.push(
      description.length > MAX_EMAIL_DESCRIPTION_LENGTH
        ? `${description.slice(0, MAX_EMAIL_DESCRIPTION_LENGTH).trimEnd()}… (full description saved in Keepwell OS)`
        : description,
    );
  }

  lines.push("");
  lines.push("PHOTOS");
  if (photoCount <= 0) {
    lines.push("None attached.");
  } else if (photoNames.length > 0) {
    lines.push(`${photoNames.length === 1 ? "1 photo" : `${photoNames.length} photos`} attached:`);
    photoNames.forEach((name, index) => lines.push(`  ${index + 1}. ${name}`));
  } else {
    lines.push(`${photoCount} ${photoCount === 1 ? "photo" : "photos"} attached.`);
  }

  const contactBits = [senderEmail, senderPhone].filter((bit): bit is string => Boolean(bit));
  if (senderName || contactBits.length > 0) {
    lines.push("");
    lines.push("CONTACT");
    if (senderName) lines.push(senderName);
    if (contactBits.length > 0) lines.push(contactBits.join(" · "));
  }

  lines.push("");
  lines.push("Thanks,");
  if (senderName) lines.push(senderName);
  lines.push("");
  lines.push("Sent from Keepwell OS — Solo OS");

  const body = lines.join("\n");
  if (body.length <= MAX_MAILTO_BODY_LENGTH) return body;
  return `${body.slice(0, MAX_MAILTO_BODY_LENGTH - 40).trimEnd()}\n… (truncated for email)`;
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
    subject: buildMaintenanceEmailSubject(
      payload,
      context.propertyLabel,
      buildPropertyLine(context),
    ),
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
