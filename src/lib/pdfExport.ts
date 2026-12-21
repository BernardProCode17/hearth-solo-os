import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

/**
 * Shared offline HTML → PDF export used by the Safety & ICE Card and the
 * Renter Care condition report:
 * - Web: `Print.printAsync` opens the browser print dialog (Save as PDF).
 * - Native: `Print.printToFileAsync` writes a local PDF, then the share sheet
 *   (`expo-sharing`) lets the user save/send it; falls back to `printAsync`.
 * No network access is required — the HTML is generated locally.
 */

export interface PdfExportResult {
  method: "print" | "share";
  uri: string | null;
}

export async function exportHtmlToPdf(
  html: string,
  dialogTitle: string,
): Promise<PdfExportResult> {
  if (Platform.OS === "web") {
    await Print.printAsync({ html });
    return { method: "print", uri: null };
  }

  const { uri } = await Print.printToFileAsync({ html });
  const sharingAvailable = await Sharing.isAvailableAsync();

  if (sharingAvailable) {
    await Sharing.shareAsync(uri, {
      mimeType: "application/pdf",
      UTI: "com.adobe.pdf",
      dialogTitle,
    });
    return { method: "share", uri };
  }

  await Print.printAsync({ html });
  return { method: "print", uri };
}
