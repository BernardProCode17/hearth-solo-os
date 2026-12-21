import { supabase } from "@/lib/supabase";
import type {
  ConditionPayload,
  LeasePayload,
  MaintenancePayload,
} from "@/lib/renterCareRules";
import type {
  ConditionLogInsert,
  ConditionLogRow,
  ConditionLogUpdate,
  LeaseProfileInsert,
  LeaseProfileRow,
  LeaseProfileUpdate,
  MaintenanceRequestInsert,
  MaintenanceRequestRow,
  MaintenanceRequestUpdate,
} from "@/types/contracts";

/**
 * Renter Care data access (`maintenance_requests`, `lease_profiles`,
 * `condition_logs` — migration `013_renter_care.sql`). Every write is scoped
 * by `user_id` and verified by returning the written row; RLS enforces
 * ownership server-side too.
 */

export type MaintenanceRequestCreateInput = MaintenancePayload;
export type MaintenanceRequestUpdateInput = Partial<MaintenancePayload>;
export type LeaseProfileCreateInput = LeasePayload;
export type LeaseProfileUpdateInput = Partial<LeasePayload>;
export type ConditionLogCreateInput = ConditionPayload;
export type ConditionLogUpdateInput = Partial<ConditionPayload>;

/** All maintenance requests for a user, newest first. */
export async function fetchMaintenanceRequests(userId: string): Promise<MaintenanceRequestRow[]> {
  const { data, error } = await supabase
    .from("maintenance_requests")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createMaintenanceRequest(
  userId: string,
  input: MaintenanceRequestCreateInput,
): Promise<MaintenanceRequestRow> {
  const row: MaintenanceRequestInsert = { user_id: userId, ...input };
  const { data, error } = await supabase
    .from("maintenance_requests")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Maintenance request could not be created.");
  return data;
}

export async function updateMaintenanceRequest(
  userId: string,
  requestId: string,
  patch: MaintenanceRequestUpdateInput,
): Promise<MaintenanceRequestRow> {
  const update: MaintenanceRequestUpdate = {};
  if (patch.title !== undefined) update.title = patch.title;
  if (patch.category !== undefined) update.category = patch.category;
  if (patch.priority !== undefined) update.priority = patch.priority;
  if (patch.status !== undefined) update.status = patch.status;
  if (patch.location_room !== undefined) update.location_room = patch.location_room;
  if (patch.description !== undefined) update.description = patch.description;
  if (patch.landlord_contact !== undefined) update.landlord_contact = patch.landlord_contact;
  if (patch.submitted_date !== undefined) update.submitted_date = patch.submitted_date;
  if (patch.scheduled_date !== undefined) update.scheduled_date = patch.scheduled_date;
  if (patch.resolved_date !== undefined) update.resolved_date = patch.resolved_date;
  if (patch.cost_estimate !== undefined) update.cost_estimate = patch.cost_estimate;
  if (patch.photo_paths !== undefined) update.photo_paths = patch.photo_paths;

  if (Object.keys(update).length === 0) {
    throw new Error("Nothing to update for this maintenance request.");
  }

  const { data, error } = await supabase
    .from("maintenance_requests")
    .update(update)
    .eq("id", requestId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Maintenance request not found or could not be updated.");
  return data;
}

export async function deleteMaintenanceRequest(
  userId: string,
  requestId: string,
): Promise<{ photo_paths: string[] }> {
  const { data, error } = await supabase
    .from("maintenance_requests")
    .delete()
    .eq("id", requestId)
    .eq("user_id", userId)
    .select("id, photo_paths")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Maintenance request not found or already deleted.");
  const paths = (data as { photo_paths?: string[] | null }).photo_paths ?? [];
  return { photo_paths: paths.filter((path) => path.trim().length > 0) };
}

/** All lease profiles for a user (active + historical), newest lease first. */
export async function fetchLeaseProfiles(userId: string): Promise<LeaseProfileRow[]> {
  const { data, error } = await supabase
    .from("lease_profiles")
    .select("*")
    .eq("user_id", userId)
    .order("lease_start", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createLeaseProfile(
  userId: string,
  input: LeaseProfileCreateInput,
): Promise<LeaseProfileRow> {
  const row: LeaseProfileInsert = { user_id: userId, ...input };
  const { data, error } = await supabase
    .from("lease_profiles")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Lease could not be created.");
  return data;
}

export async function updateLeaseProfile(
  userId: string,
  leaseId: string,
  patch: LeaseProfileUpdateInput,
): Promise<LeaseProfileRow> {
  const update: LeaseProfileUpdate = {};
  if (patch.property_label !== undefined) update.property_label = patch.property_label;
  if (patch.landlord_name !== undefined) update.landlord_name = patch.landlord_name;
  if (patch.landlord_phone !== undefined) update.landlord_phone = patch.landlord_phone;
  if (patch.landlord_email !== undefined) update.landlord_email = patch.landlord_email;
  if (patch.lease_start !== undefined) update.lease_start = patch.lease_start;
  if (patch.lease_end !== undefined) update.lease_end = patch.lease_end;
  if (patch.notice_days_before !== undefined) update.notice_days_before = patch.notice_days_before;
  if (patch.deposit_amount !== undefined) update.deposit_amount = patch.deposit_amount;
  if (patch.insurance_renewal_date !== undefined) {
    update.insurance_renewal_date = patch.insurance_renewal_date;
  }
  if (patch.notes !== undefined) update.notes = patch.notes;

  if (Object.keys(update).length === 0) {
    throw new Error("Nothing to update for this lease.");
  }

  const { data, error } = await supabase
    .from("lease_profiles")
    .update(update)
    .eq("id", leaseId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Lease not found or could not be updated.");
  return data;
}

export async function deleteLeaseProfile(userId: string, leaseId: string): Promise<void> {
  const { data, error } = await supabase
    .from("lease_profiles")
    .delete()
    .eq("id", leaseId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Lease not found or already deleted.");
}

/** All condition log entries for a user, newest logged date first. */
export async function fetchConditionLogs(userId: string): Promise<ConditionLogRow[]> {
  const { data, error } = await supabase
    .from("condition_logs")
    .select("*")
    .eq("user_id", userId)
    .order("logged_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createConditionLog(
  userId: string,
  input: ConditionLogCreateInput,
): Promise<ConditionLogRow> {
  const row: ConditionLogInsert = { user_id: userId, ...input };
  const { data, error } = await supabase
    .from("condition_logs")
    .insert(row)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Condition entry could not be created.");
  return data;
}

export async function updateConditionLog(
  userId: string,
  logId: string,
  patch: ConditionLogUpdateInput,
): Promise<ConditionLogRow> {
  const update: ConditionLogUpdate = {};
  if (patch.lease_id !== undefined) update.lease_id = patch.lease_id;
  if (patch.log_type !== undefined) update.log_type = patch.log_type;
  if (patch.room_name !== undefined) update.room_name = patch.room_name;
  if (patch.condition_rating !== undefined) update.condition_rating = patch.condition_rating;
  if (patch.notes !== undefined) update.notes = patch.notes;
  if (patch.photo_path !== undefined) update.photo_path = patch.photo_path;
  if (patch.logged_date !== undefined) update.logged_date = patch.logged_date;

  if (Object.keys(update).length === 0) {
    throw new Error("Nothing to update for this condition entry.");
  }

  const { data, error } = await supabase
    .from("condition_logs")
    .update(update)
    .eq("id", logId)
    .eq("user_id", userId)
    .select("*")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Condition entry not found or could not be updated.");
  return data;
}

/** Returns the deleted row so callers can remove its Vault photo best-effort. */
export async function deleteConditionLog(
  userId: string,
  logId: string,
): Promise<{ photo_path: string | null }> {
  const { data, error } = await supabase
    .from("condition_logs")
    .delete()
    .eq("id", logId)
    .eq("user_id", userId)
    .select("id, photo_path")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Condition entry not found or already deleted.");
  return { photo_path: (data as { photo_path?: string | null }).photo_path ?? null };
}
