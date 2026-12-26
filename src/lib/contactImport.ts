import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";

import {
  buildDeviceCandidate,
  decodeVCardBytes,
  parseVCards,
  type ContactImportCandidate,
} from "@/lib/contactImportRules";
import { readPickedFileBytes } from "@/lib/localFile";
import { devLog, getErrorDetail } from "@/lib/devLog";

/**
 * Contact import sources (v1.9.0, Batch 3): the phone address book through
 * `expo-contacts` (native only) and a `.vcf` / vCard export picked from files
 * (works on every platform, including web). Pure parsing + duplicate rules
 * live in `contactImportRules.ts`.
 */

export function canImportFromDevice(): boolean {
  return Platform.OS === "ios" || Platform.OS === "android";
}

/** Read the phone's address book (name, first phone, first email). */
export async function importContactsFromDevice(): Promise<ContactImportCandidate[]> {
  if (!canImportFromDevice()) {
    throw new Error(
      "Importing from your phone is available in the Keepwell OS mobile app. Import a .vcf file instead.",
    );
  }
  const Contacts = await import("expo-contacts");
  const permission = await Contacts.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Allow access to your contacts to import them from your phone.");
  }
  const rows = await Contacts.Contact.getAllDetails(
    [Contacts.ContactField.FULL_NAME, Contacts.ContactField.PHONES, Contacts.ContactField.EMAILS],
    { limit: 2000 },
  );
  const candidates: ContactImportCandidate[] = [];
  rows.forEach((row, index) => {
    const candidate = buildDeviceCandidate(
      {
        id: row.id,
        fullName: row.fullName ?? null,
        phones: (row.phones ?? []).map((entry) => ({ number: entry.number ?? null })),
        emails: (row.emails ?? []).map((entry) => ({ address: entry.address ?? null })),
      },
      index + 1,
    );
    if (candidate) candidates.push(candidate);
  });
  return candidates;
}

/** Pick a `.vcf` (vCard) file and parse its contacts. */
export async function importContactsFromVcfFile(): Promise<ContactImportCandidate[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["text/vcard", "text/x-vcard", "text/plain", "*/*"],
    // v1.14.2: read the granted content:// URI directly (Expo Go cannot read
    // the host.exp.exponent/cache/DocumentPicker copies).
    copyToCacheDirectory: false,
    multiple: false,
  });
  if (result.canceled) return [];
  const asset = result.assets[0];
  if (!asset) return [];
  const buffer = await readPickedFileBytes(asset.uri).catch((error: unknown) => {
    const detail = getErrorDetail(error);
    devLog("Could not read the picked .vcf file", detail);
    throw new Error(
      __DEV__
        ? `Could not read the selected file (${detail}). Please try again.`
        : "Could not read the selected file. Please try again.",
    );
  });
  const candidates = parseVCards(decodeVCardBytes(buffer));
  if (candidates.length === 0) {
    throw new Error("No contacts found in that file. Pick a .vcf (vCard) export.");
  }
  return candidates;
}
