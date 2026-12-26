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

import { ContextButton } from "@/components/navigation/ContextButton";
import { NoteCard } from "@/components/notes/NoteCard";
import { NoteEditorCard } from "@/components/notes/NoteEditorCard";
import { NotebookFormModal } from "@/components/notes/NotebookFormModal";
import { NotesCreateModal, type NotesCreateMode } from "@/components/notes/NotesCreateModal";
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
import { keepwellTokens } from "@/theme/tokens";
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
 * user notebooks (v1.3.1). v1.8.0 UI pass: a flat **All notes** pill first
 * alongside one colour-dot chip per notebook, a single selected-notebook header
 * (dot · title · count · edit pencil), and one flat note list (pinned first,
 * notebook badges inline) — no in-body add buttons; the Context Button opens
 * one modal with New Note | New Notebook and prefills the open notebook.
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
  /** v1.8.0: Context Button modal — one sheet with New Note | New Notebook. */
  const [createVisible, setCreateVisible] = useState(false);
  const [createMode, setCreateMode] = useState<NotesCreateMode>("note");
  const [viewerPath, setViewerPath] = useState<string | null>(null);

  const todayIso = getLocalTodayIso();
  const trimmedQuery = query.trim();
  const searching = trimmedQuery.length > 0;
  const displayNotes = selectNotes(notes, query);
  const allNotes = selectNotes(notes, "");
  const grouping = groupNotesByNotebook(notes, notebooks);
  const hasNotebooks = grouping.groups.length > 0;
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

  /** Context Button: opens the single create modal on the matching tab. */
  const openCreate = (mode: NotesCreateMode) => {
    setCreateMode(mode);
    setCreateVisible(true);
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
   * "For this screen" redirects with `?add=notebook` (opens the Notebook tab
   * of the Context Button modal). Each param is consumed once.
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
      setCreateMode("notebook");
      setCreateVisible(true);
    }
  }, [qParam, addParam]);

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
      <ScreenHeader title="Notes" backLabel="More" onBack={() => goBackOr("/more")} />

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
            tintColor={keepwellTokens.colors.primary}
            colors={[keepwellTokens.colors.primary]}
          />
        }
      >
        <View className="flex-row items-center rounded-xl border border-border bg-surface px-3">
          <Ionicons name="search-outline" size={18} color={keepwellTokens.colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search notes"
            placeholderTextColor={keepwellTokens.colors.textSecondary}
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
              <Ionicons name="close-circle" size={18} color={keepwellTokens.colors.textSecondary} />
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
            <ActivityIndicator color={keepwellTokens.colors.primary} />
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
        ) : (
          <>
            {/* Notebook filter: All notes first, then one colour-dot chip per notebook. */}
            <View className="mt-3 flex-row flex-wrap gap-2">
              <Pressable
                onPress={() => setSelectedNotebookId(null)}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedGroup === null }}
                accessibilityLabel={`All notes, ${notes.length} ${
                  notes.length === 1 ? "note" : "notes"
                }`}
                className={cn(
                  "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                  selectedGroup === null
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface",
                )}
              >
                <Text
                  className={cn(
                    "font-inter-semibold text-sm",
                    selectedGroup === null ? "text-primary" : "text-text-secondary",
                  )}
                >
                  All notes
                </Text>
                <View className="ml-1.5 rounded-full bg-surface-secondary px-1.5 py-0.5">
                  <Text className="font-inter-semibold text-[11px] text-text-secondary">
                    {notes.length}
                  </Text>
                </View>
              </Pressable>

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
                      "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                      selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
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
                    <View className="ml-1.5 rounded-full bg-surface-secondary px-1.5 py-0.5">
                      <Text className="font-inter-semibold text-[11px] text-text-secondary">
                        {groupNotes.length}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {!hasNotebooks ? (
              <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
                Group related notes into notebooks — tap the green + button and choose New Notebook
                (e.g. Recipes, Lease, Pet care).
              </Text>
            ) : null}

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
                  <Text className="mr-2 font-inter-regular text-xs text-text-secondary">
                    {selectedGroup.notes.length}{" "}
                    {selectedGroup.notes.length === 1 ? "note" : "notes"}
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
                      color={keepwellTokens.colors.primary}
                    />
                  </Pressable>
                </View>

                {selectedGroup.notes.length > 0 ? (
                  <GroupedCard className="mt-2">
                    {selectedGroup.notes.map((note, index) =>
                      renderNoteItem(note, false, index > 0),
                    )}
                  </GroupedCard>
                ) : (
                  <EmptyState
                    icon="document-text-outline"
                    title="No notes in this notebook yet"
                    description={`Tap the green + button — new notes are filed into ${selectedGroup.notebook.title}.`}
                    className="py-10"
                  />
                )}
              </>
            ) : allNotes.length > 0 ? (
              <GroupedCard className="mt-3">
                {allNotes.map((note, index) => renderNoteItem(note, hasNotebooks, index > 0))}
              </GroupedCard>
            ) : (
              <EmptyState
                icon="document-text-outline"
                title="No notes yet"
                description="Tap the green + button to save a reference note."
                className="py-10"
              />
            )}
          </>
        )}
      </ScrollView>

      <ContextButton
        accessibilityLabel="Add to Notes"
        accessibilityHint="Opens the New Note or New Notebook form"
        onPress={() => openCreate("note")}
      />

      <NotesCreateModal
        visible={createVisible}
        initialMode={createMode}
        initialNotebookId={selectedNotebookId}
        onClose={() => setCreateVisible(false)}
        onNotebookSubmit={(payload) => handleSaveNotebook(payload, null)}
      />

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
