import { parseIsoDateValue } from "@/lib/calendarPickerRules";
import type { ContactLike } from "@/lib/contactRules";
import { isLikelyEmail } from "@/lib/profileRules";
import { parseCurrencyInput, parseIsoDateInput, parseWholeNumberInput } from "@/lib/quickCreateRules";
import { escapeHtml } from "@/lib/safetyRules";
import { formatShortDate, getLocalTodayIso } from "@/lib/taskRules";
import { MAX_MAINTENANCE_PHOTOS } from "@/lib/vaultRules";
import type {
  ConditionLogType,
  ConditionRating,
  IsoDate,
  IsoTimestamp,
  MaintenanceCategory,
  MaintenancePriority,
  MaintenanceStatus,
} from "@/types/contracts";

/**
 * Pure Renter Care rules (v1.3): maintenance request drafts + filtering,
 * lease profiles + key-date countdowns (notice-to-vacate deadline, insurance
 * renewal), and the Move-In / Move-Out condition log + printable report HTML.
 * Zero runtime side effects so the logic can be executed directly with Node.
 */

export const MAINTENANCE_CATEGORY_OPTIONS: { value: MaintenanceCategory; label: string }[] = [
  { value: "plumbing", label: "Plumbing" },
  { value: "electrical", label: "Electrical" },
  { value: "hvac", label: "HVAC" },
  { value: "appliance", label: "Appliance" },
  { value: "pest", label: "Pest" },
  { value: "general", label: "General" },
  { value: "other", label: "Other" },
];

export const MAINTENANCE_PRIORITY_OPTIONS: { value: MaintenancePriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "urgent", label: "Urgent" },
];

export const MAINTENANCE_STATUS_OPTIONS: { value: MaintenanceStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

export const CONDITION_RATING_OPTIONS: { value: ConditionRating; label: string }[] = [
  { value: "excellent", label: "Excellent" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
  { value: "damaged", label: "Damaged" },
];

export const CONDITION_LOG_TYPE_OPTIONS: { value: ConditionLogType; label: string }[] = [
  { value: "move_in", label: "Move-In" },
  { value: "move_out", label: "Move-Out" },
];

export function getMaintenanceCategoryLabel(category: MaintenanceCategory | string | null): string {
  if (!category) return "Uncategorized";
  return MAINTENANCE_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? "Other";
}

export function getMaintenancePriorityLabel(priority: MaintenancePriority | string): string {
  return MAINTENANCE_PRIORITY_OPTIONS.find((option) => option.value === priority)?.label ?? "Normal";
}

export function getMaintenanceStatusLabel(status: MaintenanceStatus | string): string {
  return MAINTENANCE_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? "Open";
}

export function getConditionRatingLabel(rating: ConditionRating | string): string {
  return CONDITION_RATING_OPTIONS.find((option) => option.value === rating)?.label ?? "Good";
}

export function getConditionLogTypeLabel(logType: ConditionLogType | string): string {
  return CONDITION_LOG_TYPE_OPTIONS.find((option) => option.value === logType)?.label ?? "Move-In";
}

// ------------------------------------------------------------------
// Date helpers
// ------------------------------------------------------------------

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Shift an ISO date by `days` (UTC-safe calendar arithmetic). */
export function addDays(iso: IsoDate, days: number): IsoDate {
  const parts = parseIsoDateValue(iso);
  if (!parts) return iso;
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

/** Whole days from `fromIso` to `toIso` (positive when `toIso` is later). */
export function diffDays(fromIso: IsoDate, toIso: IsoDate): number {
  const from = parseIsoDateValue(fromIso);
  const to = parseIsoDateValue(toIso);
  if (!from || !to) return 0;
  const fromMs = Date.UTC(from.year, from.month - 1, from.day);
  const toMs = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((toMs - fromMs) / 86_400_000);
}

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export type RenterDraftResult<T> = { ok: true; payload: T } | { ok: false; error: string };

function parseOptionalIsoDate(
  value: string,
  label: string,
): { ok: true; value: IsoDate | null } | { ok: false; error: string } {
  if (value.trim().length === 0) return { ok: true, value: null };
  const result = parseIsoDateInput(value);
  if (result.error !== null || result.value === null) {
    return { ok: false, error: result.error ?? `Enter a valid ${label}.` };
  }
  return { ok: true, value: result.value };
}

function parseOptionalCost(
  value: string,
  label: string,
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value.trim().length === 0) return { ok: true, value: null };
  const result = parseCurrencyInput(value);
  if (result.error !== null || result.value === null) {
    return { ok: false, error: result.error ?? `Enter ${label} of 0 or more.` };
  }
  return { ok: true, value: result.value };
}

// ------------------------------------------------------------------
// Maintenance requests
// ------------------------------------------------------------------

export interface MaintenanceRequestLike {
  id: string;
  title: string;
  category: MaintenanceCategory | null;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  location_room: string | null;
  description: string | null;
  landlord_contact: string | null;
  submitted_date: IsoDate | null;
  scheduled_date: IsoDate | null;
  resolved_date: IsoDate | null;
  cost_estimate: number | null;
  /** Private vault photo object paths (migration 016; optional on older rows). */
  photo_paths?: string[] | null;
  created_at?: IsoTimestamp;
}

export interface MaintenanceDraftInput {
  title: string;
  category: MaintenanceCategory | "";
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  locationRoom: string;
  description: string;
  landlordContact: string;
  submittedDate: string;
  scheduledDate: string;
  resolvedDate: string;
  costEstimate: string;
  /** Existing + newly uploaded vault object paths (max 6). */
  photoPaths: string[];
}

export interface MaintenancePayload {
  title: string;
  category: MaintenanceCategory | null;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  location_room: string | null;
  description: string | null;
  landlord_contact: string | null;
  submitted_date: IsoDate | null;
  scheduled_date: IsoDate | null;
  resolved_date: IsoDate | null;
  cost_estimate: number | null;
  photo_paths: string[];
}

export function buildNewMaintenanceDraft(
  todayIso: IsoDate = getLocalTodayIso(),
): MaintenanceDraftInput {
  return {
    title: "",
    category: "general",
    priority: "normal",
    status: "open",
    locationRoom: "",
    description: "",
    landlordContact: "",
    submittedDate: todayIso,
    scheduledDate: "",
    resolvedDate: "",
    costEstimate: "",
    photoPaths: [],
  };
}

export function buildMaintenanceDraft(
  row: MaintenanceRequestLike | null,
  todayIso: IsoDate = getLocalTodayIso(),
): MaintenanceDraftInput {
  if (!row) return buildNewMaintenanceDraft(todayIso);
  return {
    title: row.title,
    category: row.category ?? "",
    priority: row.priority,
    status: row.status,
    locationRoom: row.location_room ?? "",
    description: row.description ?? "",
    landlordContact: row.landlord_contact ?? "",
    submittedDate: row.submitted_date ?? "",
    scheduledDate: row.scheduled_date ?? "",
    resolvedDate: row.resolved_date ?? "",
    costEstimate: row.cost_estimate != null ? String(row.cost_estimate) : "",
    photoPaths: (row.photo_paths ?? []).filter((path) => path.trim().length > 0),
  };
}

export function validateMaintenanceDraft(
  draft: MaintenanceDraftInput,
  todayIso: IsoDate = getLocalTodayIso(),
): RenterDraftResult<MaintenancePayload> {
  const title = draft.title.trim();
  if (title.length === 0) return { ok: false, error: "Enter a request title." };

  if (
    draft.category !== "" &&
    !MAINTENANCE_CATEGORY_OPTIONS.some((option) => option.value === draft.category)
  ) {
    return { ok: false, error: "Choose a valid category." };
  }
  if (!MAINTENANCE_PRIORITY_OPTIONS.some((option) => option.value === draft.priority)) {
    return { ok: false, error: "Choose a valid priority." };
  }
  if (!MAINTENANCE_STATUS_OPTIONS.some((option) => option.value === draft.status)) {
    return { ok: false, error: "Choose a valid status." };
  }

  const submitted = parseOptionalIsoDate(draft.submittedDate, "submitted date");
  if (!submitted.ok) return submitted;
  const scheduled = parseOptionalIsoDate(draft.scheduledDate, "scheduled date");
  if (!scheduled.ok) return scheduled;
  const resolved = parseOptionalIsoDate(draft.resolvedDate, "resolved date");
  if (!resolved.ok) return resolved;

  const cost = parseOptionalCost(draft.costEstimate, "a cost estimate");
  if (!cost.ok) return cost;

  // Marking a request resolved without a date stamps today.
  const resolvedDate = resolved.value ?? (draft.status === "resolved" ? todayIso : null);

  const photoPaths = (draft.photoPaths ?? [])
    .map((path) => path.trim())
    .filter((path) => path.length > 0);
  if (photoPaths.length > MAX_MAINTENANCE_PHOTOS) {
    return { ok: false, error: `Keep up to ${MAX_MAINTENANCE_PHOTOS} photos per request.` };
  }

  return {
    ok: true,
    payload: {
      title,
      category: draft.category === "" ? null : draft.category,
      priority: draft.priority,
      status: draft.status,
      location_room: trimmedOrNull(draft.locationRoom),
      description: trimmedOrNull(draft.description),
      landlord_contact: trimmedOrNull(draft.landlordContact),
      submitted_date: submitted.value,
      scheduled_date: scheduled.value,
      resolved_date: resolvedDate,
      cost_estimate: cost.value,
      photo_paths: photoPaths,
    },
  };
}

export type MaintenanceStatusFilter = "all" | MaintenanceStatus;

export const MAINTENANCE_STATUS_FILTER_OPTIONS: {
  value: MaintenanceStatusFilter;
  label: string;
}[] = [{ value: "all", label: "All" }, ...MAINTENANCE_STATUS_OPTIONS];

export interface MaintenanceStatusCounts {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
}

export function countMaintenanceByStatus(
  requests: Pick<MaintenanceRequestLike, "status">[],
): MaintenanceStatusCounts {
  const counts: MaintenanceStatusCounts = {
    total: requests.length,
    open: 0,
    in_progress: 0,
    resolved: 0,
  };
  for (const request of requests) {
    if (request.status === "open") counts.open += 1;
    else if (request.status === "in_progress") counts.in_progress += 1;
    else if (request.status === "resolved") counts.resolved += 1;
  }
  return counts;
}

const STATUS_ORDER: Record<MaintenanceStatus, number> = { open: 0, in_progress: 1, resolved: 2 };
const PRIORITY_ORDER: Record<MaintenancePriority, number> = { urgent: 0, normal: 1, low: 2 };

export function filterMaintenanceRequests<T extends MaintenanceRequestLike>(
  requests: T[],
  statusFilter: MaintenanceStatusFilter,
): T[] {
  if (statusFilter === "all") return [...requests];
  return requests.filter((request) => request.status === statusFilter);
}

/** Open first, then in progress, then resolved; urgent first; newest submitted first. */
export function sortMaintenanceRequests<T extends MaintenanceRequestLike>(requests: T[]): T[] {
  return [...requests].sort((a, b) => {
    const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    const priorityDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (priorityDiff !== 0) return priorityDiff;
    const aDate = a.submitted_date ?? a.created_at ?? "";
    const bDate = b.submitted_date ?? b.created_at ?? "";
    if (aDate !== bDate) return aDate < bDate ? 1 : -1;
    return a.title.localeCompare(b.title, "en", { sensitivity: "base" });
  });
}

export function getRenterCareErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong with Renter Care. Please try again.";
}

// ------------------------------------------------------------------
// Lease profile + key-date countdowns
// ------------------------------------------------------------------

export const DEFAULT_NOTICE_DAYS = 60;

export interface LeaseLike {
  id: string;
  property_label: string | null;
  landlord_name: string | null;
  landlord_phone: string | null;
  landlord_email: string | null;
  lease_start: IsoDate | null;
  lease_end: IsoDate | null;
  notice_days_before: number;
  deposit_amount: number | null;
  insurance_renewal_date: IsoDate | null;
  notes: string | null;
  created_at?: IsoTimestamp;
}

export interface LeaseDraftInput {
  propertyLabel: string;
  landlordName: string;
  landlordPhone: string;
  landlordEmail: string;
  leaseStart: string;
  leaseEnd: string;
  noticeDaysBefore: string;
  depositAmount: string;
  insuranceRenewalDate: string;
  notes: string;
}

export interface LeasePayload {
  property_label: string | null;
  landlord_name: string | null;
  landlord_phone: string | null;
  landlord_email: string | null;
  lease_start: IsoDate | null;
  lease_end: IsoDate | null;
  notice_days_before: number;
  deposit_amount: number | null;
  insurance_renewal_date: IsoDate | null;
  notes: string | null;
}

export function buildNewLeaseDraft(): LeaseDraftInput {
  return {
    propertyLabel: "",
    landlordName: "",
    landlordPhone: "",
    landlordEmail: "",
    leaseStart: "",
    leaseEnd: "",
    noticeDaysBefore: String(DEFAULT_NOTICE_DAYS),
    depositAmount: "",
    insuranceRenewalDate: "",
    notes: "",
  };
}

export function buildLeaseDraft(row: LeaseLike | null): LeaseDraftInput {
  if (!row) return buildNewLeaseDraft();
  return {
    propertyLabel: row.property_label ?? "",
    landlordName: row.landlord_name ?? "",
    landlordPhone: row.landlord_phone ?? "",
    landlordEmail: row.landlord_email ?? "",
    leaseStart: row.lease_start ?? "",
    leaseEnd: row.lease_end ?? "",
    noticeDaysBefore: String(row.notice_days_before),
    depositAmount: row.deposit_amount != null ? String(row.deposit_amount) : "",
    insuranceRenewalDate: row.insurance_renewal_date ?? "",
    notes: row.notes ?? "",
  };
}

export function validateLeaseDraft(draft: LeaseDraftInput): RenterDraftResult<LeasePayload> {
  const email = trimmedOrNull(draft.landlordEmail);
  if (email && !isLikelyEmail(email)) {
    return { ok: false, error: "Enter a valid landlord email, or leave it blank." };
  }

  const leaseStart = parseOptionalIsoDate(draft.leaseStart, "lease start date");
  if (!leaseStart.ok) return leaseStart;
  const leaseEnd = parseOptionalIsoDate(draft.leaseEnd, "lease end date");
  if (!leaseEnd.ok) return leaseEnd;
  if (leaseStart.value && leaseEnd.value && leaseEnd.value < leaseStart.value) {
    return { ok: false, error: "Lease end can't be before the lease start." };
  }
  const insurance = parseOptionalIsoDate(draft.insuranceRenewalDate, "insurance renewal date");
  if (!insurance.ok) return insurance;

  const daysInput = draft.noticeDaysBefore.trim();
  let noticeDays = DEFAULT_NOTICE_DAYS;
  if (daysInput.length > 0) {
    const daysResult = parseWholeNumberInput(daysInput, 0, 365, "Notice days");
    if (daysResult.error !== null || daysResult.value === null) {
      return { ok: false, error: daysResult.error ?? "Notice days must be between 0 and 365." };
    }
    noticeDays = daysResult.value;
  }

  const deposit = parseOptionalCost(draft.depositAmount, "a deposit amount");
  if (!deposit.ok) return deposit;

  return {
    ok: true,
    payload: {
      property_label: trimmedOrNull(draft.propertyLabel),
      landlord_name: trimmedOrNull(draft.landlordName),
      landlord_phone: trimmedOrNull(draft.landlordPhone),
      landlord_email: email,
      lease_start: leaseStart.value,
      lease_end: leaseEnd.value,
      notice_days_before: noticeDays,
      deposit_amount: deposit.value,
      insurance_renewal_date: insurance.value,
      notes: trimmedOrNull(draft.notes),
    },
  };
}

/** Leases newest first (lease_start desc, then created_at desc). */
export function sortLeasesForDisplay<T extends LeaseLike>(leases: T[]): T[] {
  return [...leases].sort((a, b) => {
    const aStart = a.lease_start ?? "";
    const bStart = b.lease_start ?? "";
    if (aStart !== bStart) {
      if (aStart === "") return 1;
      if (bStart === "") return -1;
      return aStart < bStart ? 1 : -1;
    }
    const aCreated = a.created_at ?? "";
    const bCreated = b.created_at ?? "";
    if (aCreated !== bCreated) return aCreated < bCreated ? 1 : -1;
    return a.id.localeCompare(b.id);
  });
}

/**
 * The ONE active lease: the most recent lease whose `lease_end` is unset or on/after
 * today. Older leases (expired) remain available as lease history.
 */
export function selectActiveLease<T extends LeaseLike>(leases: T[], todayIso: IsoDate): T | null {
  const active = leases.filter((lease) => !lease.lease_end || lease.lease_end >= todayIso);
  const sorted = sortLeasesForDisplay(active);
  return sorted[0] ?? null;
}

export interface LeaseCountdown {
  leaseId: string;
  propertyLabel: string | null;
  leaseStart: IsoDate | null;
  leaseEnd: IsoDate | null;
  noticeDaysBefore: number;
  /** Latest date to hand in notice: `lease_end - notice_days_before`. */
  noticeDeadline: IsoDate | null;
  /** Days from today to `lease_end` (negative when expired); null when unset. */
  daysLeft: number | null;
  isExpired: boolean;
  /** Days from today to the notice deadline (negative once passed). */
  daysUntilNotice: number | null;
  noticePassed: boolean;
  insuranceRenewalDate: IsoDate | null;
  insuranceDaysLeft: number | null;
  depositAmount: number | null;
}

export function buildLeaseCountdown(lease: LeaseLike, todayIso: IsoDate): LeaseCountdown {
  const noticeDays = Number.isFinite(lease.notice_days_before)
    ? Math.max(0, Math.round(lease.notice_days_before))
    : DEFAULT_NOTICE_DAYS;
  const leaseEnd = lease.lease_end ?? null;
  const daysLeft = leaseEnd ? diffDays(todayIso, leaseEnd) : null;
  const noticeDeadline = leaseEnd ? addDays(leaseEnd, -noticeDays) : null;
  const daysUntilNotice = noticeDeadline ? diffDays(todayIso, noticeDeadline) : null;
  const insuranceRenewalDate = lease.insurance_renewal_date ?? null;
  const insuranceDaysLeft = insuranceRenewalDate
    ? diffDays(todayIso, insuranceRenewalDate)
    : null;

  return {
    leaseId: lease.id,
    propertyLabel: lease.property_label,
    leaseStart: lease.lease_start,
    leaseEnd,
    noticeDaysBefore: noticeDays,
    noticeDeadline,
    daysLeft,
    isExpired: daysLeft !== null && daysLeft < 0,
    daysUntilNotice,
    noticePassed: daysUntilNotice !== null && daysUntilNotice < 0,
    insuranceRenewalDate,
    insuranceDaysLeft,
    depositAmount: lease.deposit_amount,
  };
}

/** "Today" / "Tomorrow" / "12 days left" / "3 days ago" / "No date set". */
export function formatDaysCountdown(days: number | null): string {
  if (days === null) return "No date set";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1) return `${days} days left`;
  if (days === -1) return "1 day ago";
  return `${Math.abs(days)} days ago`;
}

/** "12 days left" / "Ended 3 days ago" style label for the lease end date. */
export function getLeaseDaysLabel(countdown: LeaseCountdown): string {
  if (countdown.daysLeft === null) return "No lease end date set";
  if (countdown.daysLeft < 0) return `Lease ended ${Math.abs(countdown.daysLeft)} day${countdown.daysLeft === -1 ? "" : "s"} ago`;
  return formatDaysCountdown(countdown.daysLeft);
}

/** Notice-to-vacate label, e.g. "18 days left to give notice" / "Notice deadline passed". */
export function getNoticeDeadlineLabel(countdown: LeaseCountdown): string {
  if (countdown.daysUntilNotice === null) return "Add a lease end date to calculate";
  if (countdown.daysUntilNotice < 0) return "Notice deadline passed";
  if (countdown.daysUntilNotice === 0) return "Notice deadline is today";
  if (countdown.daysUntilNotice === 1) return "1 day left to give notice";
  return `${countdown.daysUntilNotice} days left to give notice`;
}

/** Insurance renewal label, e.g. "Renews in 45 days" / "Renewal overdue". */
export function getInsuranceRenewalLabel(countdown: LeaseCountdown): string {
  if (countdown.insuranceDaysLeft === null) return "No renewal date set";
  if (countdown.insuranceDaysLeft < 0) return "Renewal date passed";
  if (countdown.insuranceDaysLeft === 0) return "Renews today";
  if (countdown.insuranceDaysLeft === 1) return "Renews tomorrow";
  return `Renews in ${countdown.insuranceDaysLeft} days`;
}

// ------------------------------------------------------------------
// Condition logs (Move-In / Move-Out Deposit Protector)
// ------------------------------------------------------------------

export interface ConditionLogLike {
  id: string;
  lease_id: string | null;
  log_type: ConditionLogType;
  room_name: string;
  condition_rating: ConditionRating;
  notes: string | null;
  photo_path: string | null;
  logged_date: IsoDate;
  created_at?: IsoTimestamp;
}

export interface ConditionDraftInput {
  logType: ConditionLogType;
  roomName: string;
  conditionRating: ConditionRating;
  notes: string;
  loggedDate: string;
  photoPath: string | null;
  leaseId: string | null;
}

export interface ConditionPayload {
  lease_id: string | null;
  log_type: ConditionLogType;
  room_name: string;
  condition_rating: ConditionRating;
  notes: string | null;
  photo_path: string | null;
  logged_date: IsoDate;
}

export function buildNewConditionDraft(input: {
  logType?: ConditionLogType;
  todayIso?: IsoDate;
  leaseId?: string | null;
} = {}): ConditionDraftInput {
  return {
    logType: input.logType ?? "move_in",
    roomName: "",
    conditionRating: "good",
    notes: "",
    loggedDate: input.todayIso ?? getLocalTodayIso(),
    photoPath: null,
    leaseId: input.leaseId ?? null,
  };
}

export function buildConditionDraft(
  row: ConditionLogLike | null,
  defaults: { logType?: ConditionLogType; todayIso?: IsoDate; leaseId?: string | null } = {},
): ConditionDraftInput {
  if (!row) return buildNewConditionDraft(defaults);
  return {
    logType: row.log_type,
    roomName: row.room_name,
    conditionRating: row.condition_rating,
    notes: row.notes ?? "",
    loggedDate: row.logged_date,
    photoPath: row.photo_path,
    leaseId: row.lease_id ?? defaults.leaseId ?? null,
  };
}

export function validateConditionDraft(
  draft: ConditionDraftInput,
): RenterDraftResult<ConditionPayload> {
  const roomName = draft.roomName.trim();
  if (roomName.length === 0) return { ok: false, error: "Enter a room name." };
  if (!CONDITION_LOG_TYPE_OPTIONS.some((option) => option.value === draft.logType)) {
    return { ok: false, error: "Choose Move-In or Move-Out." };
  }
  if (!CONDITION_RATING_OPTIONS.some((option) => option.value === draft.conditionRating)) {
    return { ok: false, error: "Choose a condition rating." };
  }
  const dateResult = parseIsoDateInput(draft.loggedDate);
  if (dateResult.error !== null || dateResult.value === null) {
    return { ok: false, error: dateResult.error ?? "Pick a logged date." };
  }
  return {
    ok: true,
    payload: {
      lease_id: draft.leaseId,
      log_type: draft.logType,
      room_name: roomName,
      condition_rating: draft.conditionRating,
      notes: trimmedOrNull(draft.notes),
      photo_path: draft.photoPath,
      logged_date: dateResult.value,
    },
  };
}

/** Room name A→Z, then newest logged date first. */
export function sortConditionLogs<T extends ConditionLogLike>(logs: T[]): T[] {
  return [...logs].sort((a, b) => {
    const roomDiff = a.room_name.localeCompare(b.room_name, "en", { sensitivity: "base" });
    if (roomDiff !== 0) return roomDiff;
    if (a.logged_date !== b.logged_date) return a.logged_date < b.logged_date ? 1 : -1;
    const aCreated = a.created_at ?? "";
    const bCreated = b.created_at ?? "";
    if (aCreated !== bCreated) return aCreated < bCreated ? 1 : -1;
    return a.id.localeCompare(b.id);
  });
}

export interface ConditionRoomGroup<T extends ConditionLogLike = ConditionLogLike> {
  roomName: string;
  entries: T[];
}

export function groupConditionLogsByRoom<T extends ConditionLogLike>(
  logs: T[],
  logType: ConditionLogType,
): ConditionRoomGroup<T>[] {
  const sorted = sortConditionLogs(logs.filter((log) => log.log_type === logType));
  const groups: ConditionRoomGroup<T>[] = [];
  for (const entry of sorted) {
    const key = entry.room_name.trim().toLowerCase();
    const last = groups[groups.length - 1];
    if (last && last.roomName.trim().toLowerCase() === key) {
      last.entries.push(entry);
    } else {
      groups.push({ roomName: entry.room_name, entries: [entry] });
    }
  }
  return groups;
}

export function countConditionLogs(
  logs: Pick<ConditionLogLike, "log_type">[],
): { total: number; move_in: number; move_out: number } {
  const counts = { total: logs.length, move_in: 0, move_out: 0 };
  for (const log of logs) {
    if (log.log_type === "move_in") counts.move_in += 1;
    else counts.move_out += 1;
  }
  return counts;
}

export interface BuildConditionReportInput {
  lease: LeaseLike | null;
  logs: ConditionLogLike[];
  todayIso?: IsoDate;
  generatedAt?: Date;
}

function reportDate(iso: IsoDate | null | undefined, referenceIso: IsoDate): string {
  if (!iso) return "Not set";
  return formatShortDate(iso, referenceIso);
}

/**
 * Self-contained print HTML for the Move-In / Move-Out Condition Report export
 * (expo-print / share). Private photos are referenced as "Photo on file" —
 * vault objects are only reachable through short-lived signed URLs.
 */
export function buildConditionReportHtml({
  lease,
  logs,
  todayIso = getLocalTodayIso(),
  generatedAt = new Date(),
}: BuildConditionReportInput): string {
  const generatedLabel = `${formatShortDate(
    `${generatedAt.getFullYear()}-${pad2(generatedAt.getMonth() + 1)}-${pad2(generatedAt.getDate())}`,
    todayIso,
  )} ${pad2(generatedAt.getHours())}:${pad2(generatedAt.getMinutes())}`;

  const leaseHtml = lease
    ? `
    <section class="block">
      <h2>Lease</h2>
      <table class="kv">
        <tr><td>Property</td><td>${escapeHtml(lease.property_label ?? "Not set")}</td></tr>
        <tr><td>Landlord</td><td>${escapeHtml(lease.landlord_name ?? "Not set")}</td></tr>
        <tr><td>Landlord contact</td><td>${escapeHtml(
          [lease.landlord_phone, lease.landlord_email].filter(Boolean).join(" · ") || "Not set",
        )}</td></tr>
        <tr><td>Lease term</td><td>${escapeHtml(reportDate(lease.lease_start, todayIso))} – ${escapeHtml(
          reportDate(lease.lease_end, todayIso),
        )}</td></tr>
        <tr><td>Notice to vacate by</td><td>${escapeHtml(
          lease.lease_end
            ? reportDate(addDays(lease.lease_end, -Math.max(0, Math.round(lease.notice_days_before))), todayIso)
            : "Not set",
        )} (${escapeHtml(String(Math.max(0, Math.round(lease.notice_days_before))))} days before lease end)</td></tr>
        <tr><td>Deposit</td><td>${escapeHtml(
          lease.deposit_amount != null ? `$${lease.deposit_amount.toFixed(2)} CAD` : "Not set",
        )}</td></tr>
        <tr><td>Insurance renewal</td><td>${escapeHtml(
          reportDate(lease.insurance_renewal_date, todayIso),
        )}</td></tr>
      </table>
    </section>`
    : "";

  const renderSection = (logType: ConditionLogType): string => {
    const groups = groupConditionLogsByRoom(logs, logType);
    const count = groups.reduce((sum, group) => sum + group.entries.length, 0);
    const body =
      count === 0
        ? `<p class="empty">No ${escapeHtml(getConditionLogTypeLabel(logType))} entries recorded yet.</p>`
        : groups
            .map(
              (group) => `
        <div class="room">
          <div class="room-name">${escapeHtml(group.roomName)}</div>
          ${group.entries
            .map(
              (entry) => `
            <div class="entry">
              <div class="entry-head"><span class="rating">${escapeHtml(
                getConditionRatingLabel(entry.condition_rating),
              )}</span><span class="date">${escapeHtml(reportDate(entry.logged_date, todayIso))}</span></div>
              ${entry.notes ? `<div class="notes">${escapeHtml(entry.notes)}</div>` : ""}
              ${entry.photo_path ? `<div class="photo">Photo on file (private vault)</div>` : ""}
            </div>`,
            )
            .join("")}
        </div>`,
            )
            .join("");
    return `
    <section class="block">
      <h2>${escapeHtml(getConditionLogTypeLabel(logType))} condition (${count})</h2>
      ${body}
    </section>`;
  };

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Keepwell OS — Condition Report</title>
<style>
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #0F172A; margin: 32px; font-size: 13px; }
  h1 { font-size: 20px; margin: 0 0 4px 0; }
  h2 { font-size: 14px; margin: 22px 0 8px 0; padding-bottom: 4px; border-bottom: 1px solid #E2E8F0; }
  .meta { color: #475569; font-size: 12px; margin: 0 0 16px 0; }
  .kv { border-collapse: collapse; width: 100%; }
  .kv td { padding: 4px 8px 4px 0; vertical-align: top; }
  .kv td:first-child { color: #475569; width: 160px; }
  .room { border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px 12px; margin: 8px 0; }
  .room-name { font-weight: 700; margin-bottom: 6px; }
  .entry { padding: 6px 0; border-top: 1px solid #F1F5F9; }
  .entry:first-of-type { border-top: none; }
  .entry-head { display: flex; justify-content: space-between; }
  .rating { font-weight: 600; }
  .date, .photo { color: #475569; font-size: 12px; }
  .notes { margin-top: 3px; white-space: pre-wrap; }
  .empty { color: #475569; font-style: italic; }
  .footer { margin-top: 28px; color: #475569; font-size: 11px; }
</style>
</head>
<body>
  <h1>Move-In / Move-Out Condition Report</h1>
  <p class="meta">Generated ${escapeHtml(generatedLabel)} · Keepwell OS — Solo OS</p>
  ${leaseHtml}
  ${renderSection("move_in")}
  ${renderSection("move_out")}
  <p class="footer">Keep a copy with your lease for the deposit walkthrough. Photos are stored privately in your Keepwell OS Vault.</p>
</body>
</html>`;
}

// ------------------------------------------------------------------
// Lease form prefill (v1.7.0, QA batch 2)
// ------------------------------------------------------------------

export interface LandlordContactDefaults {
  landlordName: string;
  landlordPhone: string;
  landlordEmail: string;
}

/**
 * First landlord contact (favorites first, then alphabetical) used to prefill
 * a NEW lease's landlord fields. Returns null when no landlord contact exists.
 */
export function getLandlordContactDefaults(
  contacts: ContactLike[],
): LandlordContactDefaults | null {
  const landlords = contacts.filter(
    (contact) =>
      (contact.relationship ?? "") === "landlord" &&
      (contact.full_name ?? "").trim().length > 0,
  );
  if (landlords.length === 0) return null;
  const sorted = [...landlords].sort((a, b) => {
    const aFav = Boolean(a.is_favorite);
    const bFav = Boolean(b.is_favorite);
    if (aFav !== bFav) return aFav ? -1 : 1;
    return (a.full_name ?? "").localeCompare(b.full_name ?? "", "en", { sensitivity: "base" });
  });
  const pick = sorted[0];
  if (!pick) return null;
  return {
    landlordName: (pick.full_name ?? "").trim(),
    landlordPhone: (pick.phone ?? "").trim(),
    landlordEmail: (pick.email ?? "").trim(),
  };
}

/**
 * Property label prefill for a NEW lease: Profile property name, else the
 * Profile street address (+ unit when set). Empty string when neither is saved.
 */
export function buildLeasePropertyPrefill(
  profile:
    | { property_name?: string | null; address?: string | null; address_unit?: string | null }
    | null
    | undefined,
): string {
  if (!profile) return "";
  const name = (profile.property_name ?? "").trim();
  if (name.length > 0) return name;
  const address = (profile.address ?? "").trim();
  const unit = (profile.address_unit ?? "").trim();
  if (address.length === 0) return "";
  return unit.length > 0 ? `${address}, ${unit}` : address;
}
