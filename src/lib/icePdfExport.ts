import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

/**
 * Offline PDF export for the Safety & ICE Card via `expo-print`:
 * - Web: `Print.printAsync` opens the browser print dialog (Save as PDF).
 * - Native: `Print.printToFileAsync` writes a local PDF, then the share sheet
 *   (`expo-sharing`) lets the user save/send it; falls back to `printAsync`.
 * No network access is required — the HTML is generated locally.
 */

export interface IcePdfExportResult {
  method: "print" | "share";
  uri: string | null;
}

export async function exportIceCardPdf(html: string): Promise<IcePdfExportResult> {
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
      dialogTitle: "Export Safety & ICE Card",
    });
    return { method: "share", uri };
  }

  await Print.printAsync({ html });
  return { method: "print", uri };
}
