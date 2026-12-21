import { exportHtmlToPdf, type PdfExportResult } from "@/lib/pdfExport";

/**
 * Offline PDF export for the Safety & ICE Card via `expo-print` (shared
 * `exportHtmlToPdf` helper — web print dialog, native PDF + share sheet).
 */

export type IcePdfExportResult = PdfExportResult;

export async function exportIceCardPdf(html: string): Promise<IcePdfExportResult> {
  return exportHtmlToPdf(html, "Export Safety & ICE Card");
}
