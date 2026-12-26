import type { ComponentProps } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { GroupedCard, ListRow, StatusDot, type StatusDotTone } from "@/components/ui";
import { useI18n } from "@/context/LanguageContext";
import { keepwellTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

export type UpNextItem = {
  key: string;
  title: string;
  subtitle: string;
  tone: StatusDotTone;
  icon: IoniconName;
  onPress: () => void;
};

export type UpNextCardProps = {
  /** Only items that actually exist — the card renders nothing when empty. */
  items: UpNextItem[];
};

/**
 * Today "Up Next" card (v1.5 UI): compact grouped rows for the soonest bill,
 * an open maintenance request, or an upcoming expiry (ID card / lease /
 * vehicle). Renders nothing when there is nothing to surface.
 */
export function UpNextCard({ items }: UpNextCardProps) {
  const { t } = useI18n();
  if (items.length === 0) return null;

  return (
    <GroupedCard title={t("today.upNext")}>
      {items.map((item, index) => (
        <ListRow
          key={item.key}
          title={item.title}
          subtitle={item.subtitle}
          divider={index > 0}
          showChevron
          onPress={item.onPress}
          accessibilityLabel={`${item.title} — ${item.subtitle}`}
          leading={
            <View className="h-8 w-8 items-center justify-center rounded-full bg-surface-secondary">
              <Ionicons name={item.icon} size={15} color={keepwellTokens.colors.textSecondary} />
            </View>
          }
          right={<StatusDot tone={item.tone} size={7} />}
        />
      ))}
    </GroupedCard>
  );
}
