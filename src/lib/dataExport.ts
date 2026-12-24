import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { buildCsvFilename, buildCsvForTable } from "@/lib/exportCsvRules";
import {
  buildExportFilename,
  buildExportPayload,
  buildExportPdfFilename,
  serializeExportPayload,
  type DataExportData,
  type DataExportPayload,
  type ExportTableKey,
} from "@/lib/exportRules";
import { buildDataExportHtml } from "@/lib/exportReportRules";
import { exportHtmlToPdf } from "@/lib/pdfExport";
import { supabase } from "@/lib/supabase";

/**
 * Full JSON data export across the 22 core user-scoped tables (11 original +
 * purchase_items + purchase_lists + jobs + work_shifts + maintenance_requests
 * + lease_profiles + condition_logs + notebooks + vehicles + id_cards +
 * contacts; feedback excluded; metadata only for Vault/avatar Storage objects —
 * ID card front/back scans export as private Vault object paths only). Web
 * triggers a browser download; native writes a JSON file with expo-file-system
 * and opens the share sheet when available.
 */

export interface DataExportResult {
  fileName: string;
  method: "download" | "share" | "file";
  uri?: string;
}

async function selectAll<T>(table: ExportTableKey, userId: string): Promise<T[]> {
  const { data, error } = await supabase
    .from(table as never)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as T[];
}

async function selectSingleRow<T>(table: ExportTableKey, userId: string): Promise<T[]> {
  const { data, error } = await supabase
    .from(table as never)
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data ? [data as T] : [];
}

export async function fetchAllUserData(userId: string): Promise<DataExportData> {
  const [profiles, home_profile, tasks, task_logs, calendar_events, budget_bills, expenses, notes, notebooks, consumables, documents, emergency_card, purchase_items, purchase_lists, jobs, work_shifts, income_entries, maintenance_requests, lease_profiles, condition_logs, vehicles, id_cards, contacts] =
    await Promise.all([
      selectSingleRow("profiles", userId),
      selectSingleRow("home_profile", userId),
      selectAll("tasks", userId),
      selectAll("task_logs", userId),
      selectAll("calendar_events", userId),
      selectAll("budget_bills", userId),
      selectAll("expenses", userId),
      selectAll("notes", userId),
      selectAll("notebooks", userId),
      selectAll("consumables", userId),
      selectAll("documents", userId),
      selectSingleRow("emergency_card", userId),
      selectAll("purchase_items", userId),
      selectAll("purchase_lists", userId),
      selectAll("jobs", userId),
      selectAll("work_shifts", userId),
      selectAll("income_entries", userId),
      selectAll("maintenance_requests", userId),
      selectAll("lease_profiles", userId),
      selectAll("condition_logs", userId),
      selectAll("vehicles", userId),
      selectAll("id_cards", userId),
      selectAll("contacts", userId),
    ]);

  return {
    profiles,
    home_profile,
    tasks,
    task_logs,
    calendar_events,
    budget_bills,
    expenses,
    notes,
    notebooks,
    consumables,
    documents,
    emergency_card,
    purchase_items,
    purchase_lists,
    jobs,
    work_shifts,
    income_entries,
    maintenance_requests,
    lease_profiles,
    condition_logs,
    vehicles,
    id_cards,
    contacts,
  };
}

function downloadTextOnWeb(fileName: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function exportAllUserData(
  userId: string,
  userEmail: string | null,
): Promise<DataExportResult> {
  const exportedAt = new Date();
  const fileName = buildExportFilename(exportedAt);
  const data = await fetchAllUserData(userId);
  const payload = buildExportPayload({
    exportedAt,
    user: { id: userId, email: userEmail },
    data,
  });
  const json = serializeExportPayload(payload);

  if (Platform.OS === "web") {
    downloadTextOnWeb(fileName, json, "application/json");
    return { fileName, method: "download" };
  }

  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(json);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      UTI: "public.json",
      dialogTitle: "Export Hearth data",
    });
    return { fileName, method: "share", uri: file.uri };
  }

  return { fileName, method: "file", uri: file.uri };
}

export function getDataExportErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Could not export your data. Please try again.";
}


export interface DataPdfExportResult {
  fileName: string;
  method: "print" | "share";
  uri: string | null;
}

export interface DataCsvExportResult {
  fileName: string;
  method: "download" | "share" | "file";
  uri?: string;
  rowCount: number;
}

/** Full data export as a printable PDF summary (native share sheet / web print). */
export async function exportAllUserDataPdf(
  userId: string,
  userEmail: string | null,
): Promise<DataPdfExportResult> {
  const exportedAt = new Date();
  const fileName = buildExportPdfFilename(exportedAt);
  const data = await fetchAllUserData(userId);
  const payload = buildExportPayload({
    exportedAt,
    user: { id: userId, email: userEmail },
    data,
  });
  const html = buildDataExportHtml(payload);
  const result = await exportHtmlToPdf(html, "Export Hearth data (PDF)");
  return { fileName, method: result.method, uri: result.uri };
}

/** One table of an export payload as a spreadsheet-ready CSV file. */
export async function exportTableCsv(
  payload: DataExportPayload,
  tableKey: ExportTableKey,
): Promise<DataCsvExportResult> {
  const exportedAt = new Date();
  const fileName = buildCsvFilename(tableKey, exportedAt);
  const csv = buildCsvForTable(payload, tableKey);
  const rowCount = payload.data[tableKey]?.length ?? 0;

  if (Platform.OS === "web") {
    downloadTextOnWeb(fileName, csv, "text/csv;charset=utf-8");
    return { fileName, method: "download", rowCount };
  }

  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.write(csv);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      UTI: "public.comma-separated-values-text",
      dialogTitle: "Export Hearth CSV",
    });
    return { fileName, method: "share", uri: file.uri, rowCount };
  }
  return { fileName, method: "file", uri: file.uri, rowCount };
}