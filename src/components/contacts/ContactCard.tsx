import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  buildMailtoHref,
  buildTelHref,
  getContactInitials,
  getContactRelationshipLabel,
} from "@/lib/contactRules";
import { hearthTokens } from "@/theme/tokens";
import type { ContactRow } from "@/types/contracts";

export type ContactCardProps = {
  contact: ContactRow;
  pending: boolean;
  onEdit: () => void;
  onToggleFavorite: () => void;
};

/**
 * Contact book card (v1.4): initials avatar, name + relationship badge,
 * favorite star toggle, tap-to-call / tap-to-email pills, address, social
 * handles, and notes. Pencil opens the edit modal (with two-step delete).
 */
export function ContactCard({ contact, pending, onEdit, onToggleFavorite }: ContactCardProps) {
  const telHref = buildTelHref(contact.phone);
  const mailtoHref = buildMailtoHref(contact.email);

  const openLink = (url: string) => {
    void Linking.openURL(url).catch(() => undefined);
  };

  return (
    <View
      className={cn(
        "rounded-2xl border bg-surface p-4",
        contact.is_favorite ? "border-primary" : "border-border",
      )}
    >
      <View className="flex-row items-start">
        <View className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-primary-soft">
          <Text className="font-inter-bold text-base text-primary">
            {getContactInitials(contact.full_name)}
          </Text>
        </View>
        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-inter-semibold text-base text-text-primary" numberOfLines={1}>
              {contact.full_name}
            </Text>
            <Badge
              label={getContactRelationshipLabel(contact.relationship)}
              tone="neutral"
            />
          </View>
        </View>
        <Pressable
          onPress={onToggleFavorite}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={
            contact.is_favorite ? `Remove ${contact.full_name} from favorites` : `Favorite ${contact.full_name}`
          }
          hitSlop={8}
          className="ml-1 h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
        >
          {pending ? (
            <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
          ) : (
            <Ionicons
              name={contact.is_favorite ? "star" : "star-outline"}
              size={16}
              color={
                contact.is_favorite
                  ? hearthTokens.colors.warning
                  : hearthTokens.colors.textSecondary
              }
            />
          )}
        </Pressable>
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${contact.full_name}`}
          hitSlop={8}
          className="ml-1 h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
        >
          <Ionicons name="pencil-outline" size={16} color={hearthTokens.colors.primary} />
        </Pressable>
      </View>

      {contact.phone || contact.email ? (
        <View className="mt-3 flex-row flex-wrap gap-2">
          {contact.phone && telHref ? (
            <Pressable
              onPress={() => openLink(telHref)}
              accessibilityRole="link"
              accessibilityLabel={`Call ${contact.full_name} at ${contact.phone}`}
              className="flex-row items-center rounded-xl border border-primary bg-primary-soft px-3 py-1.5 active:opacity-80"
            >
              <Ionicons name="call-outline" size={14} color={hearthTokens.colors.primary} />
              <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                {contact.phone}
              </Text>
            </Pressable>
          ) : null}
          {contact.email && mailtoHref ? (
            <Pressable
              onPress={() => openLink(mailtoHref)}
              accessibilityRole="link"
              accessibilityLabel={`Email ${contact.full_name} at ${contact.email}`}
              className="flex-row items-center rounded-xl border border-border bg-surface px-3 py-1.5 active:opacity-80"
            >
              <Ionicons name="mail-outline" size={14} color={hearthTokens.colors.primary} />
              <Text
                className="ml-1.5 max-w-[180px] font-inter-semibold text-sm text-text-primary"
                numberOfLines={1}
              >
                {contact.email}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {contact.address ? (
        <View className="mt-2.5 flex-row items-start">
          <Ionicons
            name="location-outline"
            size={14}
            color={hearthTokens.colors.textSecondary}
          />
          <Text className="ml-2 flex-1 font-inter-regular text-sm text-text-secondary">
            {contact.address}
          </Text>
        </View>
      ) : null}

      {contact.social_handles ? (
        <View className="mt-2 flex-row items-start">
          <Ionicons name="at-outline" size={14} color={hearthTokens.colors.textSecondary} />
          <Text className="ml-2 flex-1 font-inter-regular text-sm text-text-secondary">
            {contact.social_handles}
          </Text>
        </View>
      ) : null}

      {contact.notes ? (
        <Text className="mt-3 font-inter-regular text-sm text-text-secondary">
          {contact.notes}
        </Text>
      ) : null}
    </View>
  );
}
