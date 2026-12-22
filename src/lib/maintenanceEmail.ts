import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as MailComposer from "expo-mail-composer";

import {
  buildMaintenanceAttachmentName,
  type MaintenanceEmailContent,
  type MaintenanceEmailStatus,
} from "@/lib/maintenanceEmailRules";
import { getCachedVaultSignedUrl } from "@/lib/signedUrlCache";

/**
 * Runtime side of the "Send request by email" maintenance action (v1.5.1):
 * hands the composed email to the device mail client through
 * `expo-mail-composer`. Picked photos attach straight from their local URIs;
 * photos already saved in the private vault are signed (short-lived link) and
 * downloaded into the app cache so the mail client can read them. Nothing is
 * deleted from the Vault and the unsaved form is never touched here.
 */

export type MaintenanceEmailAttachment =
  | { kind: "local"; uri: string }
  | { kind: "vault"; path: string };

export type MaintenanceEmailSendResult =
  | { ok: false; reason: "unavailable" }
  | {
      ok: true;
      status: MaintenanceEmailStatus;
      attachedCount: number;
      /** Non-fatal note when some photos could not be attached. */
      warning: string | null;
    };

const ATTACHMENT_SIGNED_URL_SECONDS = 300;
const EMAIL_ATTACHMENT_FOLDER = "maintenance-email";

function normalizeStatus(raw: string): MaintenanceEmailStatus {
  switch (raw) {
    case "sent":
      return "sent";
    case "saved":
      return "saved";
    case "cancelled":
      return "cancelled";
    default:
      return "undetermined";
  }
}

interface PreparedAttachments {
  uris: string[];
  failed: number;
  skippedOnWeb: boolean;
}

async function prepareAttachments(
  attachments: MaintenanceEmailAttachment[],
): Promise<PreparedAttachments> {
  if (attachments.length === 0) return { uris: [], failed: 0, skippedOnWeb: false };
  if (Platform.OS === "web") {
    // mailto: links cannot carry files; the body still lists the photo count.
    return { uris: [], failed: 0, skippedOnWeb: true };
  }

  const folder = new Directory(Paths.cache, EMAIL_ATTACHMENT_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });

  const uris: string[] = [];
  let failed = 0;
  for (let index = 0; index < attachments.length; index += 1) {
    const attachment = attachments[index];
    if (!attachment) continue;
    try {
      if (attachment.kind === "local") {
        uris.push(attachment.uri);
        continue;
      }
      const signedUrl = await getCachedVaultSignedUrl(
        attachment.path,
        ATTACHMENT_SIGNED_URL_SECONDS,
      );
      const destination = new File(
        folder,
        buildMaintenanceAttachmentName(attachment.path, index),
      );
      const file = await File.downloadFileAsync(signedUrl, destination, { idempotent: true });
      uris.push(file.uri);
    } catch {
      failed += 1;
    }
  }
  return { uris, failed, skippedOnWeb: false };
}

/**
 * Open the device mail composer pre-filled with the request. Returns
 * `{ ok: false, reason: "unavailable" }` when no mail client can be used so
 * the caller can show a helpful fallback message.
 */
export async function sendMaintenanceEmail(
  content: MaintenanceEmailContent,
  attachments: MaintenanceEmailAttachment[] = [],
): Promise<MaintenanceEmailSendResult> {
  const available = await MailComposer.isAvailableAsync();
  if (!available) return { ok: false, reason: "unavailable" };

  const prepared = await prepareAttachments(attachments);
  const result = await MailComposer.composeAsync({
    recipients: content.recipients.length > 0 ? content.recipients : undefined,
    subject: content.subject,
    body: content.body,
    attachments: prepared.uris.length > 0 ? prepared.uris : undefined,
  });

  const warnings: string[] = [];
  if (prepared.failed > 0) {
    warnings.push(
      prepared.failed === 1
        ? "1 photo could not be attached."
        : `${prepared.failed} photos could not be attached.`,
    );
  }
  if (prepared.skippedOnWeb) {
    warnings.push("Photos stay in your Vault - email links cannot carry attachments in a browser.");
  }

  return {
    ok: true,
    status: normalizeStatus(String(result.status)),
    attachedCount: prepared.uris.length,
    warning: warnings.length > 0 ? warnings.join(" ") : null,
  };
}

export function getMaintenanceEmailErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Could not open your mail app. Please try again.";
}
