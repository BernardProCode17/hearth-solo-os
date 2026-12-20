import { supabase } from "@/lib/supabase";
import type {
  EmergencyCardRow,
  EmergencyContact,
  ProfileRow,
} from "@/types/contracts";

/**
 * Safety & ICE Card data access: `emergency_card` + `profiles` reads and a
 * transactional-ish save that syncs the primary ICE contact to the profile's
 * default emergency contact (`profiles.emergency_contact_name/phone`).
 */

export interface SafetyCardSaveInput {
  blood_type: string | null;
  allergies: string | null;
  medical_conditions: string | null;
  medications: string | null;
  emergency_contacts: EmergencyContact[];
  pet_care_notes: string | null;
  entry_notes: string | null;
  primaryContact: EmergencyContact | null;
}

export interface SafetySaveResult {
  card: EmergencyCardRow;
  profile: ProfileRow;
}

export async function fetchEmergencyCard(userId: string): Promise<EmergencyCardRow | null> {
  const { data, error } = await supabase
    .from("emergency_card")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function fetchSafetyProfile(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Best-effort restore of the `emergency_card` snapshot taken before a save so a
 * failed profile sync does not leave the card and profile default out of step.
 */
async function restoreEmergencyCard(
  userId: string,
  previousCard: EmergencyCardRow | null,
): Promise<unknown> {
  if (!previousCard) {
    const { error } = await supabase.from("emergency_card").delete().eq("user_id", userId);
    return error;
  }

  const { error } = await supabase.from("emergency_card").upsert(
    {
      user_id: userId,
      blood_type: previousCard.blood_type,
      allergies: previousCard.allergies,
      medical_conditions: previousCard.medical_conditions,
      medications: previousCard.medications,
      emergency_contacts: previousCard.emergency_contacts,
      pet_care_notes: previousCard.pet_care_notes,
      entry_notes: previousCard.entry_notes,
    },
    { onConflict: "user_id" },
  );
  return error;
}

/**
 * Save the ICE card and mirror its primary contact into
 * `profiles.emergency_contact_name/phone` (nulls when no contact exists).
 * The card is the source of truth: if the profile mirror fails, the card is
 * restored to its pre-save snapshot and the error is surfaced.
 */
export async function saveSafetyCard(
  userId: string,
  input: SafetyCardSaveInput,
): Promise<SafetySaveResult> {
  const previousCard = await fetchEmergencyCard(userId);

  const { data: card, error: cardError } = await supabase
    .from("emergency_card")
    .upsert(
      {
        user_id: userId,
        blood_type: input.blood_type,
        allergies: input.allergies,
        medical_conditions: input.medical_conditions,
        medications: input.medications,
        emergency_contacts: input.emergency_contacts,
        pet_care_notes: input.pet_care_notes,
        entry_notes: input.entry_notes,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .maybeSingle();

  if (cardError) throw cardError;
  if (!card) throw new Error("Safety card could not be saved.");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        user_id: userId,
        emergency_contact_name: input.primaryContact?.name ?? null,
        emergency_contact_phone: input.primaryContact?.phone ?? null,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .maybeSingle();

  if (profileError || !profile) {
    // Compensation: roll the card back so the two writes stay consistent.
    const rollbackError = await restoreEmergencyCard(userId, previousCard);
    if (rollbackError) {
      throw new Error(
        "Safety card could not be fully saved, and the partial change could not be rolled back. Refresh and try again.",
      );
    }
    throw profileError ?? new Error("Profile default contact could not be updated.");
  }

  return { card, profile };
}

export function getSafetyErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim().length > 0) return message;
  }
  return "Something went wrong while saving your Safety & ICE Card. Please try again.";
}
