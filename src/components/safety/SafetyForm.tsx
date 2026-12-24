import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickTextField } from "@/components/quick-create/FormControls";
import { Badge, Card, InlineError } from "@/components/ui";
import { useOnboarding } from "@/context/OnboardingContext";
import { useSafety } from "@/context/SafetyContext";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import {
  validateSafetyCardDraft,
  type SafetyCardDraft,
  type SafetyCardLike,
} from "@/lib/safetyRules";
import type { EmergencyContact } from "@/types/contracts";

export type SafetyFormProps = {
  card: SafetyCardLike;
  onSaved?: () => void;
  /** Return to the read-first summary without saving. */
  onCancel?: () => void;
};

/**
 * Safety & ICE Card editor (v1.10.0 edit mode): the same fields, validation,
 * profile-default sync, and save flow as before, laid out as calm section
 * cards. The read-first view lives in SafetySummaryCard; PDF export now sits
 * there too, so the editor only saves or cancels.
 */
export function SafetyForm({ card, onSaved, onCancel }: SafetyFormProps) {
  const { saveCard } = useSafety();
  const { profile: homeProfile } = useOnboarding();
  const colors = useThemeColors();

  const [bloodType, setBloodType] = useState(card.blood_type ?? "");
  const [allergies, setAllergies] = useState(card.allergies ?? "");
  const [medicalConditions, setMedicalConditions] = useState(card.medical_conditions ?? "");
  const [medications, setMedications] = useState(card.medications ?? "");
  const [contacts, setContacts] = useState<EmergencyContact[]>(() =>
    card.emergency_contacts.map((contact) => ({ ...contact })),
  );
  const [petCareNotes, setPetCareNotes] = useState(card.pet_care_notes ?? "");
  const [entryNotes, setEntryNotes] = useState(card.entry_notes ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const hasPets = homeProfile?.has_pets ?? false;
  const petNames = (homeProfile?.pets ?? [])
    .map((pet) => pet.name.trim())
    .filter((name) => name.length > 0);

  const buildDraft = (): SafetyCardDraft => ({
    bloodType,
    allergies,
    medicalConditions,
    medications,
    contacts,
    petCareNotes,
    entryNotes,
  });

  const updateContact = (index: number, patch: Partial<EmergencyContact>) => {
    setContacts((current) =>
      current.map((contact, currentIndex) =>
        currentIndex === index ? { ...contact, ...patch } : contact,
      ),
    );
  };

  const makePrimary = (index: number) => {
    setContacts((current) =>
      current.map((contact, currentIndex) => ({
        ...contact,
        is_primary: currentIndex === index,
      })),
    );
  };

  const addContact = () => {
    setContacts((current) => [
      ...current,
      { name: "", relationship: null, phone: "", is_primary: current.length === 0 },
    ]);
  };

  const removeContact = (index: number) => {
    setContacts((current) => {
      const next = current.filter((_, currentIndex) => currentIndex !== index);
      if (next.length > 0 && !next.some((contact) => contact.is_primary)) {
        return next.map((contact, currentIndex) => ({
          ...contact,
          is_primary: currentIndex === 0,
        }));
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (saving) return;

    const result = validateSafetyCardDraft(buildDraft());
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await saveCard({ ...result.payload, primaryContact: result.primaryContact });
      onSaved?.();
      onCancel?.();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Could not save your Safety & ICE Card.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      {formError ? <InlineError message={formError} className="mb-3" /> : null}

      <Card>
        <View className="mb-1 flex-row items-center">
          <View className="mr-2.5 h-8 w-8 items-center justify-center rounded-lg bg-primary-soft">
            <Ionicons name="medkit-outline" size={16} color={colors.primary} />
          </View>
          <Text className="font-inter-semibold text-base text-text-primary">Medical</Text>
        </View>
        <QuickTextField
          label="Blood type"
          value={bloodType}
          onChangeText={setBloodType}
          placeholder="e.g. O+"
        />
        <QuickTextField
          label="Allergies"
          value={allergies}
          onChangeText={setAllergies}
          placeholder="Medications, foods, insect stings…"
          multiline
        />
        <QuickTextField
          label="Medical conditions"
          value={medicalConditions}
          onChangeText={setMedicalConditions}
          placeholder="Asthma, diabetes, etc."
          multiline
        />
        <QuickTextField
          label="Medications"
          value={medications}
          onChangeText={setMedications}
          placeholder="Current medications and doses"
          multiline
        />
      </Card>

      <Card className="mt-4">
        <View className="flex-row items-center">
          <View className="mr-2.5 h-8 w-8 items-center justify-center rounded-lg bg-primary-soft">
            <Ionicons name="people-outline" size={16} color={colors.primary} />
          </View>
          <Text className="font-inter-semibold text-base text-text-primary">Emergency contacts</Text>
        </View>
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
          The primary contact syncs to your Profile default emergency contact.
        </Text>

        {contacts.length === 0 ? (
          <Text className="mt-3 font-inter-regular text-sm text-text-secondary">
            No emergency contacts yet.
          </Text>
        ) : (
          <View className="mt-3 gap-3">
            {contacts.map((contact, index) => (
              <View
                key={`contact-${index}`}
                className="rounded-xl border border-border bg-surface-secondary p-3"
              >
                <View className="flex-row items-center justify-between">
                  {contact.is_primary ? (
                    <Badge label="Primary" tone="primary" />
                  ) : (
                    <Pressable
                      onPress={() => makePrimary(index)}
                      accessibilityRole="button"
                      accessibilityLabel="Make primary contact"
                      hitSlop={6}
                      className="rounded-full border border-border-strong bg-surface px-2.5 py-1 active:opacity-80"
                    >
                      <Text className="font-inter-semibold text-xs text-text-secondary">
                        Make primary
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => removeContact(index)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove contact ${index + 1}`}
                    hitSlop={8}
                    className="h-8 w-8 items-center justify-center rounded-full bg-surface active:opacity-80"
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.error} />
                  </Pressable>
                </View>
                <QuickTextField
                  label="Name"
                  value={contact.name}
                  onChangeText={(value) => updateContact(index, { name: value })}
                  placeholder="Contact name"
                />
                <QuickTextField
                  label="Relationship"
                  value={contact.relationship ?? ""}
                  onChangeText={(value) =>
                    updateContact(index, { relationship: value.length > 0 ? value : null })
                  }
                  placeholder="e.g. Parent, friend"
                />
                <QuickTextField
                  label="Phone"
                  value={contact.phone}
                  onChangeText={(value) => updateContact(index, { phone: value })}
                  placeholder="Phone number"
                  keyboardType="phone-pad"
                />
              </View>
            ))}
          </View>
        )}

        <Pressable
          onPress={addContact}
          accessibilityRole="button"
          accessibilityLabel="Add contact"
          className="mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80"
        >
          <Ionicons name="add" size={16} color={colors.primary} />
          <Text className="ml-1 font-inter-semibold text-sm text-primary">Add contact</Text>
        </Pressable>
      </Card>

      {hasPets ? (
        <Card className="mt-4">
          <View className="flex-row items-center">
            <View className="mr-2.5 h-8 w-8 items-center justify-center rounded-lg bg-primary-soft">
              <Ionicons name="paw-outline" size={16} color={colors.primary} />
            </View>
            <Text className="font-inter-semibold text-base text-text-primary">Pet care</Text>
          </View>
          {petNames.length > 0 ? (
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Pets on file: {petNames.join(", ")}
            </Text>
          ) : null}
          <QuickTextField
            label="Pet care notes"
            value={petCareNotes}
            onChangeText={setPetCareNotes}
            placeholder="Feeding, medications, vet contact, hiding spots"
            multiline
          />
        </Card>
      ) : null}

      <Card className="mt-4">
        <View className="flex-row items-center">
          <View className="mr-2.5 h-8 w-8 items-center justify-center rounded-lg bg-primary-soft">
            <Ionicons name="key-outline" size={16} color={colors.primary} />
          </View>
          <Text className="font-inter-semibold text-base text-text-primary">Entry notes</Text>
        </View>
        <QuickTextField
          label="Entry notes"
          value={entryNotes}
          onChangeText={setEntryNotes}
          placeholder="Spare key location, parking, building entry notes"
          multiline
        />
      </Card>

      <Pressable
        onPress={() => void handleSave()}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel="Save changes"
        className={cn(
          "mt-5 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
          saving && "opacity-70",
        )}
      >
        {saving ? (
          <ActivityIndicator color={colors.surface} />
        ) : (
          <Text className="font-inter-semibold text-base text-white">Save changes</Text>
        )}
      </Pressable>

      {onCancel ? (
        <Pressable
          onPress={onCancel}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Cancel editing"
          className={cn(
            "mt-3 flex-row items-center justify-center rounded-xl border border-border-strong bg-surface px-5 py-3 active:opacity-80",
            saving && "opacity-70",
          )}
        >
          <Text className="font-inter-semibold text-base text-text-secondary">Cancel</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
