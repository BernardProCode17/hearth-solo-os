import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { buildCsvFilename, buildCsvForTable } from "@/lib/exportCsvRules";
import {
  EXPORT_TABLE_KEYS,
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
import type { TableContracts } from "@/types/contracts";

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

/** Row type exported for one table (from the `TableContracts` mirrors). */
type ExportRow<K extends ExportTableKey> = TableContracts[K]["Row"];

/** Resolve a PostgREST list response to its rows, rethrowing the query error. */
function unwrapRows<R>(result: { data: R[] | null; error: unknown }): R[] {
  if (result.error) throw result.error;
  return result.data ?? [];
}

/** Single-row tables (profiles, home_profile, emergency_card) export as a 0/1-row array. */
function unwrapSingleRow<R>(result: { data: R | null; error: unknown }): R[] {
  if (result.error) throw result.error;
  return result.data ? [result.data] : [];
}

/**
 * Typed per-table fetchers (v1.12.0, audit Low #4 — replaces the old untyped
 * table-name casts): every table is queried with its literal name
 * so the Supabase client types check the returned rows, and the map is keyed
 * by `ExportTableKey` so a missing table is a compile error. Every query stays
 * user-scoped (`eq("user_id", userId)`); list tables are ordered oldest-first.
 */
const TABLE_FETCHERS: { [K in ExportTableKey]: (userId: string) => Promise<ExportRow<K>[]> } = {
  profiles: async (userId) =>
    unwrapSingleRow(await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle()),
  home_profile: async (userId) =>
    unwrapSingleRow(await supabase.from("home_profile").select("*").eq("user_id", userId).maybeSingle()),
  tasks: async (userId) =>
    unwrapRows(await supabase.from("tasks").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  task_logs: async (userId) =>
    unwrapRows(await supabase.from("task_logs").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  calendar_events: async (userId) =>
    unwrapRows(await supabase.from("calendar_events").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  budget_bills: async (userId) =>
    unwrapRows(await supabase.from("budget_bills").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  expenses: async (userId) =>
    unwrapRows(await supabase.from("expenses").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  notes: async (userId) =>
    unwrapRows(await supabase.from("notes").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  notebooks: async (userId) =>
    unwrapRows(await supabase.from("notebooks").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  consumables: async (userId) =>
    unwrapRows(await supabase.from("consumables").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  documents: async (userId) =>
    unwrapRows(await supabase.from("documents").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  emergency_card: async (userId) =>
    unwrapSingleRow(await supabase.from("emergency_card").select("*").eq("user_id", userId).maybeSingle()),
  purchase_items: async (userId) =>
    unwrapRows(await supabase.from("purchase_items").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  purchase_lists: async (userId) =>
    unwrapRows(await supabase.from("purchase_lists").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  jobs: async (userId) =>
    unwrapRows(await supabase.from("jobs").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  work_shifts: async (userId) =>
    unwrapRows(await supabase.from("work_shifts").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  income_entries: async (userId) =>
    unwrapRows(await supabase.from("income_entries").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  maintenance_requests: async (userId) =>
    unwrapRows(await supabase.from("maintenance_requests").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  lease_profiles: async (userId) =>
    unwrapRows(await supabase.from("lease_profiles").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  condition_logs: async (userId) =>
    unwrapRows(await supabase.from("condition_logs").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  vehicles: async (userId) =>
    unwrapRows(await supabase.from("vehicles").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  id_cards: async (userId) =>
    unwrapRows(await supabase.from("id_cards").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
  contacts: async (userId) =>
    unwrapRows(await supabase.from("contacts").select("*").eq("user_id", userId).order("created_at", { ascending: true })),
};

export async function fetchAllUserData(userId: string): Promise<DataExportData> {
  const entries = await Promise.all(
    EXPORT_TABLE_KEYS.map(async (key) => [key, await TABLE_FETCHERS[key](userId)] as const),
  );
  const data = {} as DataExportData;
  for (const [key, rows] of entries) {
    data[key] = rows;
  }
  return data;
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
      dialogTitle: "Export Keepwell OS data",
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
  const result = await exportHtmlToPdf(html, "Export Keepwell OS data (PDF)");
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
      dialogTitle: "Export Keepwell OS CSV",
    });
    return { fileName, method: "share", uri: file.uri, rowCount };
  }
  return { fileName, method: "file", uri: file.uri, rowCount };
}