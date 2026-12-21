import { parseIsoDateInput } from "@/lib/quickCreateRules";
import { formatShortDate } from "@/lib/taskRules";
import { diffDaysIso } from "@/lib/workRules";
import type { IsoDate, IsoTimestamp, VehicleType } from "@/types/contracts";

/**
 * Pure vehicle rules (v1.3.1): option lists, draft validation/builders,
 * insurance / registration / service renewal reminders + countdown labels.
 * Vehicles is gated by `profiles.has_transport` and reachable from More.
 */

export const VEHICLE_TYPE_OPTIONS: { value: VehicleType; label: string }[] = [
  { value: "car", label: "Car" },
  { value: "bike", label: "Bike" },
  { value: "scooter", label: "Scooter" },
  { value: "motorcycle", label: "Motorcycle" },
  { value: "other", label: "Other" },
];

/** Renewals / next service within this many days count as "due soon". */
export const VEHICLE_DUE_SOON_DAYS = 30;

export function isVehicleType(value: unknown): value is VehicleType {
  return (
    typeof value === "string" && VEHICLE_TYPE_OPTIONS.some((option) => option.value === value)
  );
}

export function getVehicleTypeLabel(type: string | null | undefined): string {
  const match = VEHICLE_TYPE_OPTIONS.find((option) => option.value === type);
  return match?.label ?? "Other";
}

export interface VehicleLike {
  id: string;
  name: string;
  vehicle_type: string;
  make_model: string | null;
  plate_or_serial: string | null;
  insurance_renewal_date: IsoDate | null;
  registration_renewal_date: IsoDate | null;
  last_service_date: IsoDate | null;
  next_service_date: IsoDate | null;
  notes: string | null;
  updated_at?: IsoTimestamp;
  created_at?: IsoTimestamp;
}

export interface VehicleDraftInput {
  name: string;
  vehicleType: VehicleType;
  makeModel: string;
  plateOrSerial: string;
  /** ISO date strings (`YYYY-MM-DD`) or "" when unset (matches CalendarDateField). */
  insuranceRenewalDate: string;
  registrationRenewalDate: string;
  lastServiceDate: string;
  nextServiceDate: string;
  notes: string;
}

export interface VehiclePayload {
  name: string;
  vehicle_type: VehicleType;
  make_model: string | null;
  plate_or_serial: string | null;
  insurance_renewal_date: IsoDate | null;
  registration_renewal_date: IsoDate | null;
  last_service_date: IsoDate | null;
  next_service_date: IsoDate | null;
  notes: string | null;
}

export type VehicleDraftResult =
  | { ok: true; payload: VehiclePayload }
  | { ok: false; error: string };

export function buildVehicleDraft(vehicle: VehicleLike | null): VehicleDraftInput {
  if (!vehicle) {
    return {
      name: "",
      vehicleType: "car",
      makeModel: "",
      plateOrSerial: "",
      insuranceRenewalDate: "",
      registrationRenewalDate: "",
      lastServiceDate: "",
      nextServiceDate: "",
      notes: "",
    };
  }
  return {
    name: vehicle.name,
    vehicleType: isVehicleType(vehicle.vehicle_type) ? vehicle.vehicle_type : "other",
    makeModel: vehicle.make_model ?? "",
    plateOrSerial: vehicle.plate_or_serial ?? "",
    insuranceRenewalDate: vehicle.insurance_renewal_date ?? "",
    registrationRenewalDate: vehicle.registration_renewal_date ?? "",
    lastServiceDate: vehicle.last_service_date ?? "",
    nextServiceDate: vehicle.next_service_date ?? "",
    notes: vehicle.notes ?? "",
  };
}

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptionalDate(
  value: string,
  label: string,
): { ok: true; iso: IsoDate | null } | { ok: false; error: string } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, iso: null };
  const parsed = parseIsoDateInput(trimmed);
  if (parsed.error || !parsed.value) {
    return { ok: false, error: `${label} must be a valid date (YYYY-MM-DD).` };
  }
  return { ok: true, iso: parsed.value };
}

export function validateVehicleDraft(draft: VehicleDraftInput): VehicleDraftResult {
  const name = draft.name.trim();
  if (name.length === 0) return { ok: false, error: "Enter a vehicle name." };
  if (!isVehicleType(draft.vehicleType)) {
    return { ok: false, error: "Choose a vehicle type." };
  }

  const insurance = parseOptionalDate(draft.insuranceRenewalDate, "Insurance renewal date");
  if (!insurance.ok) return insurance;
  const registration = parseOptionalDate(
    draft.registrationRenewalDate,
    "Registration renewal date",
  );
  if (!registration.ok) return registration;
  const lastService = parseOptionalDate(draft.lastServiceDate, "Last service date");
  if (!lastService.ok) return lastService;
  const nextService = parseOptionalDate(draft.nextServiceDate, "Next service date");
  if (!nextService.ok) return nextService;

  return {
    ok: true,
    payload: {
      name,
      vehicle_type: draft.vehicleType,
      make_model: blankToNull(draft.makeModel),
      plate_or_serial: blankToNull(draft.plateOrSerial),
      insurance_renewal_date: insurance.iso,
      registration_renewal_date: registration.iso,
      last_service_date: lastService.iso,
      next_service_date: nextService.iso,
      notes: blankToNull(draft.notes),
    },
  };
}

/** Vehicles A→Z by name (case-insensitive), then id. */
export function sortVehicles<T extends VehicleLike>(vehicles: T[]): T[] {
  return [...vehicles].sort((a, b) => {
    const nameDiff = a.name.localeCompare(b.name, "en", { sensitivity: "base" });
    if (nameDiff !== 0) return nameDiff;
    return a.id.localeCompare(b.id);
  });
}

export type VehicleReminderKind = "insurance" | "registration" | "service";
export type VehicleReminderStatus = "overdue" | "due-soon" | "upcoming";

export interface VehicleReminder {
  vehicleId: string;
  vehicleName: string;
  kind: VehicleReminderKind;
  /** "Insurance renewal" | "Registration renewal" | "Next service". */
  label: string;
  date: IsoDate;
  /** Days from today to the date (negative when overdue). */
  daysLeft: number;
  status: VehicleReminderStatus;
}

function buildReminder(
  vehicle: VehicleLike,
  kind: VehicleReminderKind,
  label: string,
  date: IsoDate,
  todayIso: IsoDate,
): VehicleReminder {
  const daysLeft = diffDaysIso(todayIso, date);
  const status: VehicleReminderStatus =
    daysLeft < 0 ? "overdue" : daysLeft <= VEHICLE_DUE_SOON_DAYS ? "due-soon" : "upcoming";
  return {
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    kind,
    label,
    date,
    daysLeft,
    status,
  };
}

/**
 * Insurance, registration, and next-service reminders across all vehicles,
 * soonest first (overdue dates have negative `daysLeft`). Dates are omitted
 * when unset.
 */
export function getVehicleReminders(vehicles: VehicleLike[], todayIso: IsoDate): VehicleReminder[] {
  const reminders: VehicleReminder[] = [];
  for (const vehicle of vehicles) {
    if (vehicle.insurance_renewal_date) {
      reminders.push(
        buildReminder(
          vehicle,
          "insurance",
          "Insurance renewal",
          vehicle.insurance_renewal_date,
          todayIso,
        ),
      );
    }
    if (vehicle.registration_renewal_date) {
      reminders.push(
        buildReminder(
          vehicle,
          "registration",
          "Registration renewal",
          vehicle.registration_renewal_date,
          todayIso,
        ),
      );
    }
    if (vehicle.next_service_date) {
      reminders.push(
        buildReminder(vehicle, "service", "Next service", vehicle.next_service_date, todayIso),
      );
    }
  }
  return reminders.sort((a, b) => {
    if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
    const nameDiff = a.vehicleName.localeCompare(b.vehicleName, "en", { sensitivity: "base" });
    if (nameDiff !== 0) return nameDiff;
    return a.kind.localeCompare(b.kind);
  });
}

/** Count of overdue + due-soon reminders (drives the More hub badge). */
export function countDueVehicleReminders(reminders: VehicleReminder[]): number {
  return reminders.filter((reminder) => reminder.status !== "upcoming").length;
}

/** "No date set" / "Today" / "Tomorrow" / "In 12 days" / "3 days overdue". */
export function formatVehicleDaysLabel(daysLeft: number | null): string {
  if (daysLeft === null) return "No date set";
  if (daysLeft === 0) return "Today";
  if (daysLeft === 1) return "Tomorrow";
  if (daysLeft > 1) return `In ${daysLeft} days`;
  if (daysLeft === -1) return "1 day overdue";
  return `${Math.abs(daysLeft)} days overdue`;
}

/** "Dec 26" (+ year when different) with the relative day label appended. */
export function getVehicleDateLine(
  date: IsoDate | null,
  todayIso: IsoDate,
): { dateLabel: string; daysLabel: string; daysLeft: number | null } {
  if (!date) return { dateLabel: "Not set", daysLabel: "No date set", daysLeft: null };
  const daysLeft = diffDaysIso(todayIso, date);
  return {
    dateLabel: formatShortDate(date, todayIso),
    daysLabel: formatVehicleDaysLabel(daysLeft),
    daysLeft,
  };
}

export function getVehicleErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) {
      return `Could not save this vehicle: ${message.trim()}`;
    }
  }
  return "Something went wrong while updating your vehicles. Please try again.";
}

