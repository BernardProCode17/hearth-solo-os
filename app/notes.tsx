import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickCreateHeaderButton } from "@/components/navigation/QuickCreateHeaderButton";
import { NoteCard } from "@/components/notes/NoteCard";
import { NoteEditorCard } from "@/components/notes/NoteEditorCard";
import { EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { useNotes } from "@/context/NotesContext";
import { goBackOr } from "@/lib/navigation";
import { selectNotes } from "@/lib/noteRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { NoteRow } from "@/types/contracts";

/**
 * Notes (#10): searchable reference notes, + New header, inline edit/delete,
 * pin toggle, pull-to-refresh.
 */
export default function NotesScreen() {
  const {
    notes,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    updateNote,
  } = useNotes();

  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pinPendingIds, setPinPendingIds] = useState<string[]>([]);

  const todayIso = getLocalTodayIso();
  const trimmedQuery = query.trim();
  const displayNotes = selectNotes(notes, query);

  const clearSearch = () => setQuery("");

  const handleTogglePin = (note: NoteRow) => {
    setPinPendingIds((current) =>
      current.includes(note.id) ? current : [...current, note.id],
    );
    void updateNote(note.id, { pinned: !note.pinned })
      .catch(() => undefined)
      .finally(() =>
        setPinPendingIds((current) => current.filter((id) => id !== note.id)),
      );
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader
        title="Notes"
        backLabel="More"
        onBack={() => goBackOr("/more")}
        right={<QuickCreateHeaderButton label="New" />}
      />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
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
            <Ionicons
              name="search-outline"
              size={18}
              color={hearthTokens.colors.textSecondary}
            />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search notes"
              placeholderTextColor={hearthTokens.colors.textSecondary}
              accessibilityLabel="Search notes"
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
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={hearthTokens.colors.textSecondary}
                />
              </Pressable>
            ) : null}
          </View>

          <Text className="mt-3 font-inter-medium text-sm text-text-secondary">
            {trimmedQuery.length > 0
              ? `${displayNotes.length} of ${notes.length} ${notes.length === 1 ? "note" : "notes"}`
              : `${notes.length} ${notes.length === 1 ? "note" : "notes"}`}
          </Text>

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

          {loading && notes.length === 0 ? (
            <View className="items-center py-10">
              <ActivityIndicator color={hearthTokens.colors.primary} />
            </View>
          ) : displayNotes.length > 0 ? (
            <View className="mt-3 gap-3">
              {displayNotes.map((note) =>
                editingId === note.id ? (
                  <NoteEditorCard
                    key={note.id}
                    note={note}
                    onDone={() => setEditingId(null)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <NoteCard
                    key={note.id}
                    note={note}
                    todayIso={todayIso}
                    pending={pinPendingIds.includes(note.id)}
                    onEdit={() => setEditingId(note.id)}
                    onTogglePin={() => handleTogglePin(note)}
                  />
                ),
              )}
            </View>
          ) : notes.length === 0 ? (
            <EmptyState
              icon="document-text-outline"
              title="No notes yet"
              description="Tap + New or the + button to save a reference note."
              className="py-10"
            />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No notes match"
              description={`No notes match “${trimmedQuery}”.`}
              actionLabel="Clear search"
              onAction={clearSearch}
              className="py-10"
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

