import { supabase } from "@/lib/supabase";
import type { VehiclePayload } from "@/lib/vehicleRules";
import type { VehicleInsert, VehicleRow, VehicleUpdate } from "@/types/contracts";

/**
 * Vehicles data layer (migration 014_v131_polish.sql). Own-row RLS; every
 * write is user-scoped and row-verified. Vehicles is reachable from More when
 * `profiles.has_transport` is true.
 */

export type VehicleCreateInput = VehiclePayload;
export type VehicleUpdateInput = Partial<VehiclePayload>;

const VEHICLE_COLUMNS =
  "id, user_id, name, vehicle_type, make_model, plate_or_serial, insurance_renewal_date, registration_renewal_date, last_service_date, next_service_date, photo_path, notes, created_at, updated_at";

function normalizeName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) throw new Error("Vehicle name is required.");
  return trimmed;
}

/** All vehicles for a user, alphabetical by name. */
export async function fetchVehicles(userId: string): Promise<VehicleRow[]> {
  const { data, error } = await supabase
    .from("vehicles")
    .select(VEHICLE_COLUMNS)
    .eq("user_id", userId)
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as VehicleRow[];
}

export async function createVehicle(
  userId: string,
  input: VehicleCreateInput,
): Promise<VehicleRow> {
  const insert: VehicleInsert = {
    user_id: userId,
    ...input,
    name: normalizeName(input.name),
  };

  const { data, error } = await supabase
    .from("vehicles")
    .insert(insert)
    .select(VEHICLE_COLUMNS)
    .single();

  if (error) throw error;
  return data as VehicleRow;
}

export async function updateVehicle(
  userId: string,
  vehicleId: string,
  patch: VehicleUpdateInput,
): Promise<VehicleRow> {
  const update: VehicleUpdate = { ...patch, updated_at: new Date().toISOString() };
  if (patch.name !== undefined) update.name = normalizeName(patch.name);

  const { data, error } = await supabase
    .from("vehicles")
    .update(update)
    .eq("id", vehicleId)
    .eq("user_id", userId)
    .select(VEHICLE_COLUMNS)
    .single();

  if (error) throw error;
  return data as VehicleRow;
}

export async function deleteVehicle(userId: string, vehicleId: string): Promise<void> {
  const { data, error } = await supabase
    .from("vehicles")
    .delete()
    .eq("id", vehicleId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Vehicle not found or already deleted.");
}
