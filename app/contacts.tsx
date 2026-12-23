import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { ContactCard } from "@/components/contacts/ContactCard";
import { ContactFormModal } from "@/components/contacts/ContactFormModal";
import { EmptyState, GroupedCard, InlineError, ScreenHeader } from "@/components/ui";
import { useContacts } from "@/context/ContactsContext";
import { cn } from "@/lib/cn";
import {
  CONTACT_RELATIONSHIP_OPTIONS,
  countContactsByRelationship,
  selectContacts,
  type ContactPayload,
  type ContactRelationshipFilter,
} from "@/lib/contactRules";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import { hearthTokens } from "@/theme/tokens";
import type { ContactRow } from "@/types/contracts";

/**
 * Contacts (#19, v1.4): searchable contact book with relationship filter
 * pills, favorites pinned to the top, tap-to-call / tap-to-email, and an
 * Add/Edit modal with two-step delete.
 */
export default function ContactsScreen() {
  const {
    contacts,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    createContact,
    updateContact,
    deleteContact,
  } = useContacts();

  const [query, setQuery] = useState("");
  const [relationshipFilter, setRelationshipFilter] = useState<ContactRelationshipFilter>("all");
  const [favoritePendingIds, setFavoritePendingIds] = useState<string[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactRow | null>(null);

  const trimmedQuery = query.trim();
  const counts = countContactsByRelationship(contacts);
  const displayContacts = selectContacts(contacts, query, relationshipFilter);
  const filtersActive = trimmedQuery.length > 0 || relationshipFilter !== "all";

  /** v1.7.0: Global Search jumps here with `?q=<name>` (consumed once). */
  const params = useLocalSearchParams<{ q?: string }>();
  const qParam = Array.isArray(params.q) ? params.q[0] : params.q;
  const handledQueryRef = useRef<string | null>(null);
  useEffect(() => {
    const q = (qParam ?? "").trim();
    if (!q || handledQueryRef.current === q) return;
    handledQueryRef.current = q;
    router.setParams({ q: "" });
    setRelationshipFilter("all");
    setQuery(q);
  }, [qParam]);

  const allPills: { value: ContactRelationshipFilter; label: string; count: number }[] = [
    { value: "all", label: "All", count: counts.all },
    ...CONTACT_RELATIONSHIP_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
      count: counts[option.value],
    })),
  ];
  const filterPills = allPills.filter(
    (pill) => pill.value === "all" || pill.count > 0 || pill.value === relationshipFilter,
  );

  const openAddModal = () => {
    setEditingContact(null);
    setModalVisible(true);
  };

  const openEditModal = (contact: ContactRow) => {
    setEditingContact(contact);
    setModalVisible(true);
  };

  const handleSubmit = async (payload: ContactPayload, contactId: string | null) => {
    if (contactId) {
      await updateContact(contactId, payload);
      return;
    }
    await createContact(payload);
  };

  const handleDelete = async (contact: ContactRow) => {
    await deleteContact(contact.id);
  };

  const handleToggleFavorite = (contact: ContactRow) => {
    setFavoritePendingIds((current) =>
      current.includes(contact.id) ? current : [...current, contact.id],
    );
    void updateContact(contact.id, { is_favorite: !contact.is_favorite })
      .catch(() => undefined)
      .finally(() =>
        setFavoritePendingIds((current) => current.filter((id) => id !== contact.id)),
      );
  };

  const clearFilters = () => {
    setQuery("");
    setRelationshipFilter("all");
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="Contacts"
        backLabel="More"
        onBack={() => goBackOr("/more")}
        right={
          <Pressable
            onPress={openAddModal}
            accessibilityRole="button"
            accessibilityLabel="Add contact"
            className="flex-row items-center rounded-full border border-primary bg-surface px-3 py-1.5 active:opacity-80"
          >
            <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
            <Text className="ml-1 font-inter-semibold text-sm text-primary">Add</Text>
          </Pressable>
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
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
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        <View className="flex-row items-center rounded-xl border border-border bg-surface px-3">
          <Ionicons name="search-outline" size={18} color={hearthTokens.colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search contacts"
            placeholderTextColor={hearthTokens.colors.textSecondary}
            accessibilityLabel="Search contacts"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            className="ml-2 flex-1 py-2.5 font-inter-regular text-base text-text-primary"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              className="active:opacity-70"
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={hearthTokens.colors.textSecondary}
              />
            </Pressable>
          ) : null}
        </View>

        <View className="mt-3 flex-row flex-wrap gap-2">
          {filterPills.map((pill) => {
            const selected = relationshipFilter === pill.value;
            return (
              <Pressable
                key={pill.value}
                onPress={() => setRelationshipFilter(pill.value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`Filter ${pill.label}, ${pill.count} contacts`}
                className={cn(
                  "rounded-full border px-3 py-1.5 active:opacity-80",
                  selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                )}
              >
                <Text
                  className={cn(
                    "font-inter-semibold text-sm",
                    selected ? "text-primary" : "text-text-secondary",
                  )}
                >
                  {pill.label} ({pill.count})
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className="mt-3 font-inter-medium text-sm text-text-secondary">
          {filtersActive
            ? `${displayContacts.length} of ${contacts.length} ${contacts.length === 1 ? "contact" : "contacts"}`
            : `${contacts.length} ${contacts.length === 1 ? "contact" : "contacts"}`}
        </Text>

        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => {
              void refresh();
            }}
            className="mt-3"
          />
        ) : null}

        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mt-3" />
        ) : null}

        {loading && contacts.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : displayContacts.length > 0 ? (
          <GroupedCard className="mt-3">
            {displayContacts.map((contact, index) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                pending={favoritePendingIds.includes(contact.id)}
                divider={index > 0}
                onEdit={() => openEditModal(contact)}
                onToggleFavorite={() => handleToggleFavorite(contact)}
              />
            ))}
          </GroupedCard>
        ) : contacts.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="No contacts yet"
            description="Tap Add to save people and services — family, landlord, emergency numbers, and more."
            actionLabel="Add contact"
            onAction={openAddModal}
            className="py-10"
          />
        ) : (
          <EmptyState
            icon="search-outline"
            title="No contacts match"
            description="Try a different search or relationship filter."
            actionLabel="Clear filters"
            onAction={clearFilters}
            className="py-10"
          />
        )}
      </ScrollView>

      <ContactFormModal
        visible={modalVisible}
        contact={editingContact}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
      />
    </View>
  );
}

