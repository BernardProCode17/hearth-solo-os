import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { QuickCreateHeaderButton } from "@/components/navigation/QuickCreateHeaderButton";
import { NoteCard } from "@/components/notes/NoteCard";
import { NoteEditorCard } from "@/components/notes/NoteEditorCard";
import { NotebookFormModal } from "@/components/notes/NotebookFormModal";
import { EmptyState, GroupedCard, InlineError, PrivateImage, ScreenHeader } from "@/components/ui";
import { useNotes } from "@/context/NotesContext";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import {
  getNotebookColorHex,
  getNotebookForNote,
  groupNotesByNotebook,
  selectNotes,
  type NotebookPayload,
} from "@/lib/noteRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { hearthTokens } from "@/theme/tokens";
import type { NoteRow, NotebookRow } from "@/types/contracts";

/** Full-size private photo viewer for a note attachment (v1.6.1, migration 018). */
function NotePhotoViewer({
  photoPath,
  onClose,
}: {
  photoPath: string | null;
  onClose: () => void;
}) {
  return (
    <Modal visible={photoPath !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/80 px-4">
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close photo preview"
          className="absolute inset-0"
        />
        {photoPath ? (
          <View className="w-full items-center">
            <PrivateImage
              storagePath={photoPath}
              accessibilityLabel="Note photo"
              contentFit="contain"
              style={{ width: "100%", height: 320 }}
            />
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close photo preview"
              className="mt-4 rounded-xl bg-surface px-5 py-2.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-primary">Close</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

/**
 * Notes (#10): searchable reference notes organised into Single Notes +
 * user notebooks (v1.3.1). Notebook chips filter the list; notes move between
 * notebooks in the inline editor / Quick Create. Pin toggle, pull-to-refresh.
 * v1.6.1: note photo thumbnails open a full-size private viewer.
 */
export default function NotesScreen() {
  const {
    notes,
    notebooks,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    updateNote,
    createNotebook,
    updateNotebook,
    deleteNotebook,
  } = useNotes();

  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pinPendingIds, setPinPendingIds] = useState<string[]>([]);
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [notebookModalVisible, setNotebookModalVisible] = useState(false);
  const [editingNotebook, setEditingNotebook] = useState<NotebookRow | null>(null);
  const [viewerPath, setViewerPath] = useState<string | null>(null);

  const todayIso = getLocalTodayIso();
  const trimmedQuery = query.trim();
  const searching = trimmedQuery.length > 0;
  const displayNotes = selectNotes(notes, query);
  const grouping = groupNotesByNotebook(notes, notebooks);
  const selectedGroup =
    selectedNotebookId !== null
      ? (grouping.groups.find((group) => group.notebook.id === selectedNotebookId) ?? null)
      : null;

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

  const openEditNotebookModal = (notebook: NotebookRow) => {
    setEditingNotebook(notebook);
    setNotebookModalVisible(true);
  };

  const handleSaveNotebook = async (payload: NotebookPayload, notebookId: string | null) => {
    if (notebookId) {
      await updateNotebook(notebookId, payload);
      return;
    }
    const created = await createNotebook(payload);
    setSelectedNotebookId(created.id);
  };

  const handleDeleteNotebook = async (notebook: NotebookRow) => {
    await deleteNotebook(notebook.id);
    setSelectedNotebookId((current) => (current === notebook.id ? null : current));
  };

  /**
   * v1.7.0: Global Search jumps here with `?q=<title>`; Quick Create's
   * "For this screen" redirects with `?add=notebook`. Each param is consumed once.
   */
  const params = useLocalSearchParams<{ q?: string; add?: string; t?: string }>();
  const qParam = Array.isArray(params.q) ? params.q[0] : params.q;
  const addParam = Array.isArray(params.add) ? params.add[0] : params.add;
  const handledParamRef = useRef<string | null>(null);
  useEffect(() => {
    const q = (qParam ?? "").trim();
    const add = (addParam ?? "").trim().toLowerCase();
    if (!q && add !== "notebook") return;
    const key = `${q}:${add}`;
    if (handledParamRef.current === key) return;
    handledParamRef.current = key;
    router.setParams({ q: "", add: "", t: "" });
    if (q) {
      setSelectedNotebookId(null);
      setQuery(q);
    }
    if (add === "notebook") {
      setEditingNotebook(null);
      setNotebookModalVisible(true);
    }
  }, [qParam, addParam]);

  /** Opens Quick Create with this notebook preselected for the new note. */
  const openAddNoteToNotebook = (notebookId: string) => {
    router.push({
      pathname: "/quick-create",
      params: { suggest: "note", action: "note", notebook: notebookId },
    });
  };

  const renderNoteItem = (note: NoteRow, showNotebookBadge: boolean, divider: boolean) => {
    if (editingId === note.id) {
      return (
        <NoteEditorCard
          key={note.id}
          note={note}
          onDone={() => setEditingId(null)}
          onCancel={() => setEditingId(null)}
        />
      );
    }
    const notebook = showNotebookBadge ? getNotebookForNote(note, notebooks) : null;
    return (
      <NoteCard
        key={note.id}
        note={note}
        todayIso={todayIso}
        pending={pinPendingIds.includes(note.id)}
        notebook={notebook ? { title: notebook.title, color: notebook.color } : null}
        divider={divider}
        onOpenPhoto={(path) => setViewerPath(path)}
        onEdit={() => setEditingId(note.id)}
        onTogglePin={() => handleTogglePin(note)}
      />
    );
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="Notes"
        backLabel="More"
        onBack={() => goBackOr("/more")}
        right={<QuickCreateHeaderButton label="New" />}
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
          {searching
            ? `${displayNotes.length} of ${notes.length} ${notes.length === 1 ? "note" : "notes"}`
            : `${notes.length} ${notes.length === 1 ? "note" : "notes"}${
                notebooks.length > 0
                  ? ` · ${notebooks.length} ${notebooks.length === 1 ? "notebook" : "notebooks"}`
                  : ""
              }`}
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
        ) : searching ? (
          displayNotes.length > 0 ? (
            <GroupedCard className="mt-3">
              {displayNotes.map((note, index) => renderNoteItem(note, true, index > 0))}
            </GroupedCard>
          ) : (
            <EmptyState
              icon="search-outline"
              title="No notes match"
              description={`No notes match “${trimmedQuery}”.`}
              actionLabel="Clear search"
              onAction={clearSearch}
              className="py-10"
            />
          )
        ) : notes.length === 0 && notebooks.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No notes yet"
            description="Tap + New or the + button to save a reference note."
            className="py-10"
          />
        ) : (
          <>
            <View className="mt-4">
              <Text className="font-inter-semibold text-base text-text-primary">Notebooks</Text>

              {grouping.groups.length > 0 ? (
                <View className="mt-2 flex-row flex-wrap gap-2">
                  {grouping.groups.map(({ notebook, notes: groupNotes }) => {
                    const selected = selectedNotebookId === notebook.id;
                    return (
                      <Pressable
                        key={notebook.id}
                        onPress={() =>
                          setSelectedNotebookId((current) =>
                            current === notebook.id ? null : notebook.id,
                          )
                        }
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Notebook ${notebook.title}, ${groupNotes.length} ${
                          groupNotes.length === 1 ? "note" : "notes"
                        }`}
                        className={cn(
                          "flex-row items-center rounded-2xl border px-3 py-2 active:opacity-80",
                          selected
                            ? "border-primary bg-primary-soft"
                            : "border-border bg-surface",
                        )}
                      >
                        <View
                          className="mr-2 h-3 w-3 rounded-full"
                          style={{ backgroundColor: getNotebookColorHex(notebook.color) }}
                        />
                        <Text
                          className={cn(
                            "max-w-[150px] font-inter-semibold text-sm",
                            selected ? "text-primary" : "text-text-primary",
                          )}
                          numberOfLines={1}
                        >
                          {notebook.title}
                        </Text>
                        <View className="ml-2 rounded-full bg-surface-secondary px-2 py-0.5">
                          <Text className="font-inter-semibold text-xs text-text-secondary">
                            {groupNotes.length}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                  Group related notes into notebooks (e.g. Recipes, Lease, Pet care).
                </Text>
              )}
            </View>


            {selectedGroup ? (
              <>
                <View className="mt-5 flex-row items-center">
                  <View
                    className="mr-2 h-3.5 w-3.5 rounded-full"
                    style={{
                      backgroundColor: getNotebookColorHex(selectedGroup.notebook.color),
                    }}
                  />
                  <Text
                    className="flex-1 font-inter-semibold text-base text-text-primary"
                    numberOfLines={1}
                  >
                    {selectedGroup.notebook.title}
                  </Text>
                  <Pressable
                    onPress={() => openEditNotebookModal(selectedGroup.notebook)}
                    accessibilityRole="button"
                    accessibilityLabel="Edit notebook"
                    hitSlop={8}
                    className="h-8 w-8 items-center justify-center rounded-full bg-surface active:opacity-80"
                  >
                    <Ionicons
                      name="pencil-outline"
                      size={16}
                      color={hearthTokens.colors.primary}
                    />
                  </Pressable>
                </View>
                <View className="mt-2 flex-row flex-wrap items-center gap-2">
                  <Pressable
                    onPress={() => openAddNoteToNotebook(selectedGroup.notebook.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Add note to ${selectedGroup.notebook.title}`}
                    className="flex-row items-center rounded-xl border border-primary bg-primary-soft px-3 py-1.5 active:opacity-80"
                  >
                    <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
                    <Text className="font-inter-semibold text-sm text-primary">Add note</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setSelectedNotebookId(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Show Single Notes"
                    className="rounded-xl border border-border bg-surface px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-sm text-text-secondary">
                      All notes
                    </Text>
                  </Pressable>
                  <Text className="ml-auto font-inter-regular text-xs text-text-secondary">
                    {selectedGroup.notes.length}{" "}
                    {selectedGroup.notes.length === 1 ? "note" : "notes"}
                  </Text>
                </View>

                {selectedGroup.notes.length > 0 ? (
                  <GroupedCard className="mt-3">
                    {selectedGroup.notes.map((note, index) => renderNoteItem(note, false, index > 0))}
                  </GroupedCard>
                ) : (
                  <EmptyState
                    icon="document-text-outline"
                    title="No notes in this notebook yet"
                    description="Tap Add note above and it will be filed in this notebook."
                    className="py-10"
                  />
                )}
              </>
            ) : (
              <>
                <View className="mt-5 flex-row items-center justify-between">
                  <Text className="font-inter-semibold text-base text-text-primary">
                    Single Notes
                  </Text>
                  <Text className="font-inter-regular text-xs text-text-secondary">
                    {grouping.singleNotes.length}
                  </Text>
                </View>
                {grouping.singleNotes.length > 0 ? (
                  <GroupedCard className="mt-2">
                    {grouping.singleNotes.map((note, index) =>
                      renderNoteItem(note, false, index > 0),
                    )}
                  </GroupedCard>
                ) : (
                  <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                    No single notes — tap a notebook above to open it.
                  </Text>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>

      <NotePhotoViewer photoPath={viewerPath} onClose={() => setViewerPath(null)} />

      <NotebookFormModal
        visible={notebookModalVisible}
        notebook={editingNotebook}
        onClose={() => setNotebookModalVisible(false)}
        onSubmit={handleSaveNotebook}
        onDelete={handleDeleteNotebook}
      />
    </View>
  );
}

