import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as MailComposer from "expo-mail-composer";

import { getCachedVaultSignedUrl } from "@/lib/signedUrlCache";
import {
  getSupportEmail,
  type SupportEmailStatus,
} from "@/lib/supportRules";

/**
 * Runtime side of the Feedback -> Email support flow (v1.10.0, Batch 4):
 * hands the ticket to the device mail client through `expo-mail-composer`
 * (`mailto:` on web). A picked screenshot attaches from its local URI; a
 * screenshot already stored in the private vault is signed (short-lived) and
 * downloaded into the app cache first.
 */

export type SupportEmailAttachment =
  | { kind: "local"; uri: string }
  | { kind: "vault"; path: string };

export type SupportEmailSendResult =
  | { ok: false; reason: "unavailable" }
  | {
      ok: true;
      status: SupportEmailStatus;
      attachedCount: number;
      /** Non-fatal note when the screenshot could not be attached. */
      warning: string | null;
    };

const ATTACHMENT_SIGNED_URL_SECONDS = 300;
const EMAIL_ATTACHMENT_FOLDER = "support-email";

function normalizeStatus(raw: string): SupportEmailStatus {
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
  uri: string | null;
  failed: boolean;
  skippedOnWeb: boolean;
}

async function prepareAttachment(
  attachment: SupportEmailAttachment | null,
): Promise<PreparedAttachments> {
  if (!attachment) return { uri: null, failed: false, skippedOnWeb: false };
  if (Platform.OS === "web") {
    // mailto: links cannot carry files; the body still notes the screenshot.
    return { uri: null, failed: false, skippedOnWeb: true };
  }
  try {
    if (attachment.kind === "local") {
      return { uri: attachment.uri, failed: false, skippedOnWeb: false };
    }
    const folder = new Directory(Paths.cache, EMAIL_ATTACHMENT_FOLDER);
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    const signedUrl = await getCachedVaultSignedUrl(attachment.path, ATTACHMENT_SIGNED_URL_SECONDS);
    const extension = /\.([A-Za-z0-9]+)$/.exec(attachment.path.trim())?.[1] ?? "jpg";
    const destination = new File(folder, `support-screenshot.${extension.toLowerCase()}`);
    const file = await File.downloadFileAsync(signedUrl, destination, { idempotent: true });
    return { uri: file.uri, failed: false, skippedOnWeb: false };
  } catch {
    return { uri: null, failed: true, skippedOnWeb: false };
  }
}

/**
 * Open the device mail composer addressed to support. Returns
 * `{ ok: false, reason: "unavailable" }` when no mail client can be used.
 */
export async function sendSupportEmail(
  content: { subject: string; body: string },
  attachment: SupportEmailAttachment | null = null,
): Promise<SupportEmailSendResult> {
  const available = await MailComposer.isAvailableAsync();
  if (!available) return { ok: false, reason: "unavailable" };

  const prepared = await prepareAttachment(attachment);
  const result = await MailComposer.composeAsync({
    recipients: [getSupportEmail()],
    subject: content.subject,
    body: content.body,
    attachments: prepared.uri ? [prepared.uri] : undefined,
  });

  const warnings: string[] = [];
  if (prepared.failed) {
    warnings.push("The screenshot could not be attached.");
  }
  if (prepared.skippedOnWeb) {
    warnings.push("Screenshots can't be attached in a browser - mention it in the message.");
  }

  return {
    ok: true,
    status: normalizeStatus(String(result.status)),
    attachedCount: prepared.uri ? 1 : 0,
    warning: warnings.length > 0 ? warnings.join(" ") : null,
  };
}
