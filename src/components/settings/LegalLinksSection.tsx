import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useThemeColors } from "@/context/ThemeContext";
import type { LegalDocKey } from "@/lib/legalContent";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

/**
 * Reusable legal link rows (v1.14.0): one shared source for the Privacy Policy
 * / Terms of Service rows so the About Keepwell OS card (and any future
 * surface) never duplicates them. Both rows open the existing in-app readable
 * `app/legal.tsx` route. v1.14.1: the old `SupportEmailRow` was removed — the
 * About card no longer links to Email support (support lives in Feedback only).
 */
export const LEGAL_LINK_ROWS: {
  doc: LegalDocKey;
  label: string;
  description: string;
  icon: IoniconName;
}[] = [
  {
    doc: "privacy",
    label: "Privacy Policy",
    description: "What Keepwell OS collects and stores",
    icon: "shield-checkmark-outline",
  },
  {
    doc: "terms",
    label: "Terms of Service",
    description: "The rules for using Keepwell OS",
    icon: "document-text-outline",
  },
];

export type LegalLinksRowsProps = {
  /** Draw a hairline divider above the first row (default true). */
  dividerFirst?: boolean;
};

/** Privacy Policy + Terms of Service rows -> `/legal?doc=privacy|terms`. */
export function LegalLinksRows({ dividerFirst = true }: LegalLinksRowsProps) {
  const colors = useThemeColors();

  return (
    <>
      {LEGAL_LINK_ROWS.map((row, index) => (
        <Pressable
          key={row.doc}
          onPress={() => router.push({ pathname: "/legal", params: { doc: row.doc } })}
          accessibilityRole="button"
          accessibilityLabel={`Open ${row.label}`}
          className={`flex-row items-center py-3 active:opacity-70 ${
            index > 0 || dividerFirst ? "border-t border-border" : ""
          }`}
        >
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
            <Ionicons name={row.icon} size={18} color={colors.primary} />
          </View>
          <View className="flex-1">
            <Text className="font-inter-semibold text-sm text-text-primary">{row.label}</Text>
            <Text className="font-inter-regular text-xs text-text-secondary">{row.description}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
        </Pressable>
      ))}
    </>
  );
}
