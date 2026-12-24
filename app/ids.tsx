import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";

import { IdCardFormModal } from "@/components/ids/IdCardFormModal";
import { IdCardTile } from "@/components/ids/IdCardTile";
import { ContextButton } from "@/components/navigation/ContextButton";
import { VaultLockGate, VaultLockNowButton } from "@/components/vault/VaultLockGate";
import { Badge, EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { useIdCards } from "@/context/IdCardsContext";
import { useThemeColors } from "@/context/ThemeContext";
import { useVaultLock } from "@/context/VaultLockContext";
import { goBackOr } from "@/lib/navigation";
import {
  countExpiringIdCards,
  getIdCardExpiry,
  getIdCardExpiryLabel,
  getIdCardStatusBadge,
  sortIdCards,
} from "@/lib/idCardRules";
import type { IdCardSavePayload } from "@/lib/idCards";
import { getLocalTodayIso } from "@/lib/taskRules";
import type { IdCardRow } from "@/types/contracts";

/**
 * ID Cards (#18, v1.4): wallet-style private ID cards. Document numbers are
 * masked by default (tap the eye to reveal); front/back scans live in the
 * private `vault` bucket and preview only through short-lived signed URLs.
 * Expiry countdown warnings appear at 90 days; expired cards are flagged.
 */
export default function IdCardsScreen() {
  const {
    cards,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    createIdCard,
    updateIdCard,
    deleteIdCard,
  } = useIdCards();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingCard, setEditingCard] = useState<IdCardRow | null>(null);
  /** Bumped on pull-to-refresh and when the screen loses focus to re-mask every card. */
  const [revealResetKey, setRevealResetKey] = useState(0);
  const colors = useThemeColors();
  const lock = useVaultLock();
  const showLockGate = lock.enabled && !lock.unlocked;
  const canUseContent = lock.ready && !showLockGate;

  useFocusEffect(
    useCallback(() => {
      // On blur (leaving the screen) re-mask all cards so nothing stays revealed.
      return () => {
        setRevealResetKey((key) => key + 1);
      };
    }, []),
  );

  const handleRefresh = () => {
    setRevealResetKey((key) => key + 1);
    void refresh();
  };

  const todayIso = getLocalTodayIso();
  const sortedCards = sortIdCards(cards);
  const expiringCount = countExpiringIdCards(sortedCards, todayIso);
  const watchCards = sortedCards
    .map((card) => ({ card, expiry: getIdCardExpiry(card, todayIso) }))
    .filter((entry) => entry.expiry.isExpiringSoon)
    .sort((a, b) => (a.expiry.daysLeft ?? 0) - (b.expiry.daysLeft ?? 0));

  const openAddModal = () => {
    setEditingCard(null);
    setModalVisible(true);
  };

  const openEditModal = (card: IdCardRow) => {
    setEditingCard(card);
    setModalVisible(true);
  };

  const handleSubmit = async (payload: IdCardSavePayload, cardId: string | null) => {
    if (cardId) {
      await updateIdCard(cardId, payload);
      return;
    }
    await createIdCard(payload);
  };

  const handleDelete = async (card: IdCardRow) => {
    await deleteIdCard(card.id);
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="ID Cards"
        backLabel="More"
        onBack={() => goBackOr("/more")}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 112 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {!lock.ready ? (
          <View className="items-center py-10">
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : showLockGate ? (
          <VaultLockGate scope="ids" />
        ) : (
          <>
        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => {
              void refresh();
            }}
            className="mb-3"
          />
        ) : null}

        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mb-3" />
        ) : null}

        <View className="mb-3 flex-row items-start rounded-xl border border-primary bg-primary-soft px-3 py-2.5">
          <Ionicons name="lock-closed-outline" size={15} color={colors.primary} />
          <Text className="ml-2 flex-1 font-inter-medium text-xs text-primary">
            Numbers stay masked until you tap the eye. Scans are stored privately in your Vault
            and only load through short-lived signed links.
          </Text>
        </View>

        {loading && cards.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <>
            {watchCards.length > 0 ? (
              <View className="mb-4 rounded-2xl border border-border bg-surface p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="font-inter-semibold text-base text-text-primary">
                    Expiry watch
                  </Text>
                  <Badge label={`${expiringCount} need attention`} tone="warning" />
                </View>
                <View className="mt-2 gap-2.5">
                  {watchCards.map(({ card, expiry }) => {
                    const badge = getIdCardStatusBadge(expiry);
                    return (
                      <View key={card.id} className="flex-row items-center justify-between">
                        <View className="flex-1 pr-2">
                          <Text
                            className="font-inter-semibold text-sm text-text-primary"
                            numberOfLines={1}
                          >
                            {card.label}
                          </Text>
                          <Text
                            className="font-inter-regular text-xs text-text-secondary"
                            numberOfLines={1}
                          >
                            {getIdCardExpiryLabel(expiry, todayIso)}
                          </Text>
                        </View>
                        {badge ? <Badge label={badge.label} tone={badge.tone} /> : null}
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}


            <View className="mb-2 flex-row items-center justify-between">
              <Text className="font-inter-semibold text-base text-text-primary">Wallet</Text>
              <View className="flex-row items-center gap-2">
                <Text className="font-inter-regular text-xs text-text-secondary">
                  {cards.length} {cards.length === 1 ? "card" : "cards"}
                </Text>
                <VaultLockNowButton scope="ids" />
              </View>
            </View>

            {sortedCards.length > 0 ? (
              <View className="gap-3">
                {sortedCards.map((card) => (
                  <IdCardTile
                    key={card.id}
                    card={card}
                    todayIso={todayIso}
                    resetKey={revealResetKey}
                    onEdit={() => openEditModal(card)}
                  />
                ))}
              </View>
            ) : (
              <EmptyState
                icon="card-outline"
                title="No ID cards yet"
                description="Tap the green + button to keep your passport, licence, or health card details and private scans in one wallet."
                actionLabel="Add ID card"
                onAction={openAddModal}
                className="py-10"
              />
            )}
          </>
        )}
          </>
        )}
      </ScrollView>

      {canUseContent ? (
        <ContextButton
          accessibilityLabel="Add ID card"
          accessibilityHint="Opens the Add ID Card form"
          onPress={openAddModal}
        />
      ) : null}

      <IdCardFormModal
        visible={modalVisible}
        card={editingCard}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
      />
    </View>
  );
}

