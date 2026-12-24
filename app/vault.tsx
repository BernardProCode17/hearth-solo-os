import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { ContextButton } from "@/components/navigation/ContextButton";
import { VaultLockGate, VaultLockNowButton } from "@/components/vault/VaultLockGate";
import { DocumentCard } from "@/components/vault/DocumentCard";
import { EmptyState, GroupedCard, InlineError, ScreenHeader } from "@/components/ui";
import { useDocuments } from "@/context/DocumentsContext";
import { useThemeColors } from "@/context/ThemeContext";
import { useVaultLock } from "@/context/VaultLockContext";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import { getLocalTodayIso } from "@/lib/taskRules";
import { selectDocuments } from "@/lib/vaultRules";
import type { DocumentRow } from "@/types/contracts";

/**
 * Vault (#5): private Storage documents with search, upload/add (Context Button
 * opens Quick Create in a Document-only, locked form with a file picker),
 * signed-URL open, delete. Supplies are never created from Vault (v1.6.1).
 * v1.8.0: header + replaced by the bottom-center Context Button.
 */
export default function VaultScreen() {
  const {
    documents,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    pendingIds,
    refresh,
    deleteDocument,
    getDocumentSignedUrl,
  } = useDocuments();

  const [query, setQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const colors = useThemeColors();
  const lock = useVaultLock();
  const showLockGate = lock.enabled && !lock.unlocked;
  const canUseContent = lock.ready && !showLockGate;

  const todayIso = getLocalTodayIso();
  const trimmedQuery = query.trim();
  const displayDocuments = selectDocuments(documents, query);

  const clearSearch = () => setQuery("");

  /** v1.7.0: Global Search jumps here with `?q=<title>` (consumed once). */
  const params = useLocalSearchParams<{ q?: string }>();
  const qParam = Array.isArray(params.q) ? params.q[0] : params.q;
  const handledQueryRef = useRef<string | null>(null);
  useEffect(() => {
    const q = (qParam ?? "").trim();
    if (!q || handledQueryRef.current === q) return;
    handledQueryRef.current = q;
    router.setParams({ q: "" });
    setQuery(q);
  }, [qParam]);

  const openAddDocument = () => {
    // Vault is documents-only (v1.6.1): lock the quick-create form to
    // Document mode so supplies are never created from this flow.
    router.push({
      pathname: "/quick-create",
      params: {
        suggest: "supply_document",
        mode: "document",
        action: "supply_document",
        lock: "document",
      },
    });
  };

  const handleOpen = async (doc: DocumentRow) => {
    if (openingId) return;
    setOpeningId(doc.id);
    try {
      const url = await getDocumentSignedUrl(doc.id);
      await Linking.openURL(url);
    } catch {
      // actionError banner surfaces the failure.
    } finally {
      setOpeningId(null);
    }
  };

  const handleDelete = (doc: DocumentRow) => {
    void deleteDocument(doc.id)
      .catch(() => undefined)
      .finally(() => setConfirmDeleteId(null));
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="Vault"
        backLabel="More"
        onBack={() => goBackOr("/more")}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 112 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode={KEYBOARD_DISMISS_MODE}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void refresh();
            }}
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
          <VaultLockGate scope="vault" />
        ) : (
          <>
            <View className="flex-row items-center rounded-xl border border-border bg-surface px-3">
              <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search documents"
                placeholderTextColor={colors.textSecondary}
                accessibilityLabel="Search documents"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                className="ml-2 flex-1 py-2.5 font-inter-regular text-base text-text-primary"
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={clearSearch}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  className="active:opacity-70"
                >
                  <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>

            <View className="mt-3 flex-row items-center justify-between">
              <Text className="font-inter-medium text-sm text-text-secondary">
                {trimmedQuery.length > 0
                  ? `${displayDocuments.length} of ${documents.length} ${documents.length === 1 ? "document" : "documents"}`
                  : `${documents.length} ${documents.length === 1 ? "document" : "documents"}`}
              </Text>
              <VaultLockNowButton scope="vault" />
            </View>

            {error ? (
              <InlineError
                message={error}
                actionLabel="Retry"
                onAction={() => {
                  void refresh();
                }}
                className="mt-4"
              />
            ) : null}

            {actionError ? (
              <InlineError message={actionError} onDismiss={clearActionError} className="mt-3" />
            ) : null}

            {loading && documents.length === 0 ? (
              <View className="items-center py-10">
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : displayDocuments.length > 0 ? (
              <GroupedCard className="mt-3">
                {displayDocuments.map((doc, index) => (
                  <DocumentCard
                    key={doc.id}
                    document={doc}
                    todayIso={todayIso}
                    pending={pendingIds.includes(doc.id)}
                    opening={openingId === doc.id}
                    confirmDelete={confirmDeleteId === doc.id}
                    divider={index > 0}
                    onOpen={() => {
                      void handleOpen(doc);
                    }}
                    onRequestDelete={() => setConfirmDeleteId(doc.id)}
                    onCancelDelete={() => setConfirmDeleteId(null)}
                    onConfirmDelete={() => handleDelete(doc)}
                  />
                ))}
              </GroupedCard>
            ) : documents.length === 0 ? (
              <EmptyState
                icon="folder-open-outline"
                title="No documents yet"
                description="Tap the green + button to upload a home document to your private Vault."
                actionLabel="Add document"
                onAction={openAddDocument}
                className="py-10"
              />
            ) : (
              <EmptyState
                icon="search-outline"
                title="No documents match"
                description={`No documents match “${trimmedQuery}”.`}
                actionLabel="Clear search"
                onAction={clearSearch}
                className="py-10"
              />
            )}
          </>
        )}
      </ScrollView>

      {canUseContent ? (
        <ContextButton
          accessibilityLabel="Add document"
          accessibilityHint="Opens the Add Document form"
          onPress={openAddDocument}
        />
      ) : null}
    </View>
  );
}

