import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { getNoteExcerpt, getNoteUpdatedLabel, getNotebookColorHex } from "@/lib/noteRules";
import { hearthTokens } from "@/theme/tokens";
import type { IsoDate, NoteRow } from "@/types/contracts";

export type NoteCardNotebookBadge = {
  title: string;
  color: string | null;
};

export type NoteCardProps = {
  note: NoteRow;
  todayIso: IsoDate;
  pending: boolean;
  /** Notebook badge shown when the note belongs to a notebook (v1.3.1). */
  notebook?: NoteCardNotebookBadge | null;
  onEdit: () => void;
  onTogglePin: () => void;
};

/** Notes list card: tap the body to edit; trailing pin toggles pinned state. */
export function NoteCard({
  note,
  todayIso,
  pending,
  notebook,
  onEdit,
  onTogglePin,
}: NoteCardProps) {
  const excerpt = getNoteExcerpt(note.body, 120);
  const updatedLabel = getNoteUpdatedLabel(note.updated_at, todayIso);

  return (
    <View className="flex-row items-start rounded-2xl border border-border bg-surface p-4">
      <Pressable
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit note ${note.title}`}
        className="flex-1 active:opacity-70"
      >
        <View className="flex-row items-center">
          {note.pinned ? (
            <View className="mr-1.5">
              <Ionicons name="pin" size={14} color={hearthTokens.colors.primary} />
            </View>
          ) : null}
          <Text
            className="flex-1 font-inter-semibold text-base text-text-primary"
            numberOfLines={1}
          >
            {note.title}
          </Text>
        </View>
        {notebook ? (
          <View className="mt-1.5 flex-row items-center self-start rounded-full border border-border bg-surface-secondary px-2 py-0.5">
            <View
              className="mr-1.5 h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: getNotebookColorHex(notebook.color) }}
            />
            <Text
              className="font-inter-medium text-xs text-text-secondary"
              numberOfLines={1}
            >
              {notebook.title}
            </Text>
          </View>
        ) : null}
        {excerpt ? (
          <Text
            className="mt-1 font-inter-regular text-sm text-text-secondary"
            numberOfLines={2}
          >
            {excerpt}
          </Text>
        ) : null}
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          {updatedLabel}
        </Text>
      </Pressable>

      <Pressable
        onPress={onTogglePin}
        disabled={pending}
        accessibilityRole="button"
        accessibilityLabel={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
        hitSlop={8}
        className="ml-3 h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
      >
        {pending ? (
          <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
        ) : (
          <Ionicons
            name={note.pinned ? "pin" : "pin-outline"}
            size={16}
            color={
              note.pinned ? hearthTokens.colors.primary : hearthTokens.colors.textSecondary
            }
          />
        )}
      </Pressable>
    </View>
  );
}
