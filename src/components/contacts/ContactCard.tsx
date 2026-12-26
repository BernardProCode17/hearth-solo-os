import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import {
  buildMailtoHref,
  buildTelHref,
  formatContactAddress,
  formatContactSocials,
  getContactInitials,
  getContactRelationshipLabel,
} from "@/lib/contactRules";
import { keepwellTokens } from "@/theme/tokens";
import type { ContactRow } from "@/types/contracts";

export type ContactCardProps = {
  contact: ContactRow;
  pending: boolean;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  onEdit: () => void;
  onToggleFavorite: () => void;
};

/**
 * Contact book flat row (v1.5 UI 3): hairline-divided row inside a GroupedCard —
 * initials avatar, name + muted relationship meta, favorite star + edit pencil,
 * compact tap-to-call / tap-to-email links, then address / social / notes as
 * muted single lines.
 */
export function ContactCard({
  contact,
  pending,
  divider = false,
  onEdit,
  onToggleFavorite,
}: ContactCardProps) {
  const telHref = buildTelHref(contact.phone);
  const mailtoHref = buildMailtoHref(contact.email);
  const addressLine = formatContactAddress(contact);
  const socialsLine = formatContactSocials(contact);
  const metaParts = [getContactRelationshipLabel(contact.relationship), contact.phone].filter(
    (part): part is string => Boolean(part),
  );

  const openLink = (url: string) => {
    void Linking.openURL(url).catch(() => undefined);
  };

  return (
    <View className={cn("px-4 py-3", divider && "border-t border-border")}>
      <View className="flex-row items-center">
        <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
          <Text className="font-inter-semibold text-xs text-primary">
            {getContactInitials(contact.full_name)}
          </Text>
        </View>
        <View className="flex-1 pr-2">
          <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
            {contact.full_name}
          </Text>
          {metaParts.length > 0 ? (
            <Text
              className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
              numberOfLines={1}
            >
              {metaParts.join(" · ")}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={onToggleFavorite}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={
            contact.is_favorite
              ? `Remove ${contact.full_name} from favorites`
              : `Favorite ${contact.full_name}`
          }
          hitSlop={8}
          className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary"
        >
          {pending ? (
            <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
          ) : (
            <Ionicons
              name={contact.is_favorite ? "star" : "star-outline"}
              size={16}
              color={
                contact.is_favorite
                  ? keepwellTokens.colors.warning
                  : keepwellTokens.colors.textSecondary
              }
            />
          )}
        </Pressable>
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${contact.full_name}`}
          hitSlop={8}
          className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary"
        >
          <Ionicons name="pencil-outline" size={15} color={keepwellTokens.colors.textSecondary} />
        </Pressable>
      </View>

      {contact.phone || contact.email ? (
        <View className="mt-1.5 flex-row flex-wrap items-center gap-x-4 gap-y-1 pl-11">
          {contact.phone && telHref ? (
            <Pressable
              onPress={() => openLink(telHref)}
              accessibilityRole="link"
              accessibilityLabel={`Call ${contact.full_name} at ${contact.phone}`}
              hitSlop={6}
              className="flex-row items-center active:opacity-70"
            >
              <Ionicons name="call-outline" size={12} color={keepwellTokens.colors.primary} />
              <Text className="ml-1 font-inter-medium text-xs text-primary">{contact.phone}</Text>
            </Pressable>
          ) : null}
          {contact.email && mailtoHref ? (
            <Pressable
              onPress={() => openLink(mailtoHref)}
              accessibilityRole="link"
              accessibilityLabel={`Email ${contact.full_name} at ${contact.email}`}
              hitSlop={6}
              className="flex-row items-center active:opacity-70"
            >
              <Ionicons name="mail-outline" size={12} color={keepwellTokens.colors.primary} />
              <Text
                className="ml-1 max-w-[170px] font-inter-medium text-xs text-primary"
                numberOfLines={1}
              >
                {contact.email}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {addressLine.length > 0 ? (
        <Text
          className="mt-1 font-inter-regular text-[11px] text-text-secondary"
          numberOfLines={2}
        >
          {addressLine}
        </Text>
      ) : null}
      {socialsLine.length > 0 ? (
        <Text
          className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
          numberOfLines={2}
        >
          {socialsLine}
        </Text>
      ) : null}
      {contact.notes ? (
        <Text
          className="mt-1 font-inter-regular text-xs text-text-secondary"
          numberOfLines={2}
        >
          {contact.notes}
        </Text>
      ) : null}
    </View>
  );
}
