import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, Card } from "@/components/ui";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import {
  buildPhoneLink,
  buildTextLink,
  getEmergencyContactsForDisplay,
  getSafetyMedicalRows,
  type SafetyCardLike,
} from "@/lib/safetyRules";
import type { EmergencyContact } from "@/types/contracts";

export type SafetySummaryCardProps = {
  card: SafetyCardLike;
  /** Show the Pet care section (from `home_profile.has_pets`). */
  hasPets: boolean;
  petNames: string[];
  exporting: boolean;
  onEdit: () => void;
  onExportPdf: () => void;
  onActionError: (message: string) => void;
};

/**
 * Safety & ICE calm summary (v1.10.0, Batch 4): the read-first view of the card
 * — a primary emergency contact with one-tap Call / Text, compact medical rows,
 * pet care and entry notes — with Edit and Export PDF as the only two actions.
 * The editable form lives in SafetyForm behind "Edit card".
 */
export function SafetySummaryCard({
  card,
  hasPets,
  petNames,
  exporting,
  onEdit,
  onExportPdf,
  onActionError,
}: SafetySummaryCardProps) {
  const colors = useThemeColors();
  const contacts = getEmergencyContactsForDisplay(card.emergency_contacts);
  const medicalRows = getSafetyMedicalRows(card);
  const entryNotes = (card.entry_notes ?? "").trim();
  const petCareNotes = (card.pet_care_notes ?? "").trim();

  const openLink = (link: string | null) => {
    if (!link) return;
    void Linking.openURL(link).catch(() => {
      onActionError("Could not open your phone app on this device.");
    });
  };

  return (
    <View>
      <Card>
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-semibold text-base text-text-primary">
            Emergency contacts
          </Text>
          <Text className="font-inter-regular text-xs text-text-secondary">
            {contacts.length} {contacts.length === 1 ? "contact" : "contacts"}
          </Text>
        </View>

        {contacts.length === 0 ? (
          <View className="mt-3 items-start rounded-xl border border-border bg-surface-secondary px-3 py-3">
            <Text className="font-inter-regular text-sm text-text-secondary">
              No emergency contacts yet.
            </Text>
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              accessibilityLabel="Add an emergency contact"
              className="mt-2 rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-primary">Add contact</Text>
            </Pressable>
          </View>
        ) : (
          <View className="mt-3 gap-2.5">
            {contacts.map((contact, index) => (
              <ContactRow
                key={`${contact.name}-${index}`}
                contact={contact}
                highlight={contact.is_primary === true}
                onCall={() => openLink(buildPhoneLink(contact.phone))}
                onText={() => openLink(buildTextLink(contact.phone))}
              />
            ))}
          </View>
        )}
      </Card>

      <Card className="mt-4">
        <Text className="font-inter-semibold text-base text-text-primary">Medical</Text>
        <View className="mt-2">
          {medicalRows.map((row, index) => (
            <View
              key={row.key}
              className={cn(
                "flex-row items-start py-2.5",
                index > 0 && "border-t border-border",
              )}
            >
              <Text className="w-28 font-inter-medium text-xs text-text-secondary">
                {row.label}
              </Text>
              {row.key === "bloodType" && row.value ? (
                <Badge label={row.value} tone="primary" />
              ) : row.value ? (
                <Text className="flex-1 font-inter-medium text-sm text-text-primary">
                  {row.value}
                </Text>
              ) : (
                <Text className="flex-1 font-inter-regular text-sm text-text-secondary">
                  Not set
                </Text>
              )}
            </View>
          ))}
        </View>
      </Card>

      {hasPets ? (
        <Card className="mt-4">
          <Text className="font-inter-semibold text-base text-text-primary">Pet care</Text>
          {petNames.length > 0 ? (
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Pets on file: {petNames.join(", ")}
            </Text>
          ) : null}
          <Text
            className={cn(
              "mt-2 font-inter-regular text-sm",
              petCareNotes.length > 0 ? "text-text-primary" : "text-text-secondary",
            )}
          >
            {petCareNotes.length > 0 ? petCareNotes : "Not set"}
          </Text>
        </Card>
      ) : null}

      <Card className="mt-4">
        <Text className="font-inter-semibold text-base text-text-primary">Entry notes</Text>
        <Text
          className={cn(
            "mt-2 font-inter-regular text-sm",
            entryNotes.length > 0 ? "text-text-primary" : "text-text-secondary",
          )}
        >
          {entryNotes.length > 0 ? entryNotes : "Not set"}
        </Text>
      </Card>

      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel="Edit safety card"
        className="mt-5 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80"
      >
        <Ionicons name="create-outline" size={18} color={colors.surface} />
        <Text className="ml-1.5 font-inter-semibold text-base text-white">Edit card</Text>
      </Pressable>

      <Pressable
        onPress={onExportPdf}
        disabled={exporting}
        accessibilityRole="button"
        accessibilityLabel="Export PDF"
        className={cn(
          "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-5 py-3 active:opacity-80",
          exporting && "opacity-60",
        )}
      >
        {exporting ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <Ionicons name="download-outline" size={18} color={colors.primary} />
            <Text className="ml-1.5 font-inter-semibold text-base text-primary">Export PDF</Text>
          </>
        )}
      </Pressable>
      <Text className="mt-2 text-center font-inter-regular text-xs text-text-secondary">
        PDF export works offline — web opens print/Save as PDF; mobile saves and shares the file.
      </Text>
    </View>
  );
}

function ContactRow({
  contact,
  highlight,
  onCall,
  onText,
}: {
  contact: EmergencyContact;
  highlight: boolean;
  onCall: () => void;
  onText: () => void;
}) {
  const colors = useThemeColors();
  const hasPhone = Boolean(buildPhoneLink(contact.phone));
  const meta = [contact.relationship, contact.phone]
    .map((part) => (part ?? "").trim())
    .filter((part) => part.length > 0)
    .join(" · ");

  return (
    <View
      className={cn(
        "rounded-xl border px-3 py-3",
        highlight ? "border-primary bg-primary-soft" : "border-border bg-surface-secondary",
      )}
    >
      <View className="flex-row items-center">
        <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-surface">
          <Ionicons
            name={highlight ? "shield-checkmark-outline" : "person-outline"}
            size={18}
            color={highlight ? colors.primary : colors.textSecondary}
          />
        </View>
        <View className="flex-1 pr-2">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-inter-semibold text-sm text-text-primary" numberOfLines={1}>
              {contact.name || "Emergency contact"}
            </Text>
            {highlight ? <Badge label="Primary" tone="primary" /> : null}
          </View>
          {meta.length > 0 ? (
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">{meta}</Text>
          ) : null}
        </View>
      </View>

      {hasPhone ? (
        <View className="mt-2.5 flex-row gap-2">
          <Pressable
            onPress={onCall}
            accessibilityRole="button"
            accessibilityLabel={`Call ${contact.name || "emergency contact"}`}
            className="flex-1 flex-row items-center justify-center rounded-xl bg-primary px-3 py-2 active:opacity-80"
          >
            <Ionicons name="call-outline" size={15} color={colors.surface} />
            <Text className="ml-1.5 font-inter-semibold text-sm text-white">Call</Text>
          </Pressable>
          <Pressable
            onPress={onText}
            accessibilityRole="button"
            accessibilityLabel={`Text ${contact.name || "emergency contact"}`}
            className="flex-1 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-3 py-2 active:opacity-80"
          >
            <Ionicons name="chatbubble-outline" size={15} color={colors.primary} />
            <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Text</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
