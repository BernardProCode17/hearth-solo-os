import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { IdPhotoThumb } from "@/components/ids/IdPhotoThumb";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  getDocumentNumberDisplay,
  getIdCardExpiry,
  getIdCardExpiryLabel,
  getIdCardStatusBadge,
  getIdCardTypeLabel,
} from "@/lib/idCardRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type { IdCardRow, IsoDate } from "@/types/contracts";

export type IdCardTileProps = {
  card: IdCardRow;
  todayIso: IsoDate;
  onEdit: () => void;
  /** Bumped by the screen on pull-to-refresh / blur to re-mask every card. */
  resetKey?: number | string;
};

/**
 * Wallet-style ID card tile (v1.4, v1.5 UI 3 fixes). The document number is
 * masked by default (`•••••4567`) and revealed only via the eye/eye-off
 * toggle, which now renders on every card that has a number OR scans. The same
 * reveal gate hides both the masked number and the front/back private Vault
 * scan previews. Reveal state resets when the card changes, on refresh, and on
 * screen blur (via `resetKey`).
 */
export function IdCardTile({ card, todayIso, onEdit, resetKey = 0 }: IdCardTileProps) {
  const [revealed, setRevealed] = useState(false);
  const [expandedSide, setExpandedSide] = useState<"front" | "back" | null>(null);

  // Re-mask whenever a different card row is rendered in this slot, on refresh
  // (resetKey bump) and when the screen loses focus.
  useEffect(() => {
    setRevealed(false);
    setExpandedSide(null);
  }, [card.id, card.updated_at, resetKey]);

  const expiry = getIdCardExpiry(card, todayIso);
  const expiryLabel = getIdCardExpiryLabel(expiry, todayIso);
  const statusBadge = getIdCardStatusBadge(expiry);
  const numberDisplay = getDocumentNumberDisplay(card.document_number, revealed);
  const hasNumber = Boolean(card.document_number && card.document_number.trim().length > 0);
  const hasFront = Boolean(card.front_photo_path);
  const hasBack = Boolean(card.back_photo_path);
  const hasPhotos = hasFront || hasBack;

  const expiryTextClass = expiry.isExpired
    ? "text-error"
    : expiry.isExpiringSoon
      ? "text-warning"
      : "text-text-secondary";

  const toggleReveal = () => {
    setRevealed((current) => !current);
    setExpandedSide(null);
  };

  const toggleExpanded = (side: "front" | "back") => {
    setExpandedSide((current) => (current === side ? null : side));
  };

  return (
    <View className="rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-start">
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
          <Ionicons name="card-outline" size={20} color={hearthTokens.colors.primary} />
        </View>
        <View className="flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="font-inter-semibold text-base text-text-primary" numberOfLines={1}>
              {card.label}
            </Text>
            <Badge label={getIdCardTypeLabel(card.card_type)} tone="neutral" />
            {statusBadge ? <Badge label={statusBadge.label} tone={statusBadge.tone} /> : null}
          </View>
          {card.holder_name ? (
            <Text className="mt-0.5 font-inter-regular text-sm text-text-secondary">
              {card.holder_name}
            </Text>
          ) : null}
          {card.issuing_region ? (
            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
              {card.issuing_region}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${card.label}`}
          hitSlop={8}
          className="ml-2 h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
        >
          <Ionicons name="pencil-outline" size={16} color={hearthTokens.colors.primary} />
        </Pressable>
      </View>

      <View className="mt-3 gap-2 rounded-xl bg-surface-secondary p-3">
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-medium text-xs text-text-secondary">Document number</Text>
          <View className="flex-row items-center">
            <Text
              className="font-inter-semibold text-sm text-text-primary"
              accessibilityLabel={
                hasNumber && !revealed ? "Document number hidden" : "Document number"
              }
            >
              {numberDisplay ?? "Not set"}
            </Text>
            {hasNumber || hasPhotos ? (
              <Pressable
                onPress={toggleReveal}
                accessibilityRole="button"
                accessibilityLabel={revealed ? "Hide card details" : "Reveal card details"}
                accessibilityState={{ expanded: revealed }}
                hitSlop={10}
                className={cn(
                  "ml-2 h-9 w-9 items-center justify-center rounded-full border active:opacity-80",
                  revealed
                    ? "border-primary bg-primary-soft"
                    : "border-border-strong bg-surface",
                )}
              >
                <Ionicons
                  name={revealed ? "eye-off-outline" : "eye-outline"}
                  size={18}
                  color={hearthTokens.colors.primary}
                />
              </Pressable>
            ) : null}
          </View>
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-medium text-xs text-text-secondary">Expiry</Text>
          <Text style={tabularNums} className={cn("font-inter-semibold text-xs", expiryTextClass)}>
            {expiryLabel}
          </Text>
        </View>
        {card.issue_date ? (
          <View className="flex-row items-center justify-between">
            <Text className="font-inter-medium text-xs text-text-secondary">Issued</Text>
            <Text style={tabularNums} className="font-inter-semibold text-xs text-text-primary">
              {card.issue_date}
            </Text>
          </View>
        ) : null}
      </View>

      {hasPhotos ? (
        revealed ? (
          <View className="mt-3">
            <View className="flex-row gap-3">
              {hasFront && card.front_photo_path ? (
                <Pressable
                  onPress={() => toggleExpanded("front")}
                  accessibilityRole="button"
                  accessibilityLabel="Preview front scan"
                  className="active:opacity-80"
                >
                  <IdPhotoThumb
                    filePath={card.front_photo_path}
                    sideLabel="front"
                    width={96}
                    height={64}
                  />
                  <Text className="mt-1 text-center font-inter-regular text-[10px] text-text-secondary">
                    {expandedSide === "front" ? "Hide front" : "Front"}
                  </Text>
                </Pressable>
              ) : null}
              {hasBack && card.back_photo_path ? (
                <Pressable
                  onPress={() => toggleExpanded("back")}
                  accessibilityRole="button"
                  accessibilityLabel="Preview back scan"
                  className="active:opacity-80"
                >
                  <IdPhotoThumb
                    filePath={card.back_photo_path}
                    sideLabel="back"
                    width={96}
                    height={64}
                  />
                  <Text className="mt-1 text-center font-inter-regular text-[10px] text-text-secondary">
                    {expandedSide === "back" ? "Hide back" : "Back"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            {expandedSide === "front" && card.front_photo_path ? (
              <View className="mt-2">
                <IdPhotoThumb
                  filePath={card.front_photo_path}
                  sideLabel="front (full size)"
                  width="full"
                  height={200}
                />
              </View>
            ) : null}
            {expandedSide === "back" && card.back_photo_path ? (
              <View className="mt-2">
                <IdPhotoThumb
                  filePath={card.back_photo_path}
                  sideLabel="back (full size)"
                  width="full"
                  height={200}
                />
              </View>
            ) : null}
            <Text className="mt-2 font-inter-regular text-[10px] text-text-secondary">
              Scans load from your private Vault through short-lived signed links.
            </Text>
          </View>
        ) : (
          <Pressable
            onPress={toggleReveal}
            accessibilityRole="button"
            accessibilityLabel="Reveal card details and scans"
            className="mt-3 flex-row items-center rounded-xl border border-border bg-surface-secondary px-3 py-2 active:opacity-80"
          >
            <Ionicons
              name="lock-closed-outline"
              size={14}
              color={hearthTokens.colors.textSecondary}
            />
            <Text className="ml-2 flex-1 font-inter-regular text-xs text-text-secondary">
              Front/back scans hidden — tap the eye (or here) to reveal this card.
            </Text>
          </Pressable>
        )
      ) : null}

      {card.notes ? (
        <Text className="mt-3 font-inter-regular text-sm text-text-secondary">{card.notes}</Text>
      ) : null}
    </View>
  );
}

