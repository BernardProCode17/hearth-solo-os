import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { NotePhotoThumb } from "@/components/notes/NotePhotoThumb";
import { cn } from "@/lib/cn";
import {
  getNoteExcerpt,
  getNotePhotoPaths,
  getNoteUpdatedLabel,
  getNotebookColorHex,
} from "@/lib/noteRules";
import { keepwellTokens } from "@/theme/tokens";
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
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  /** Open the full-size viewer for an attached photo (v1.6.1). */
  onOpenPhoto?: (photoPath: string) => void;
  onEdit: () => void;
  onTogglePin: () => void;
};

/**
 * Notes flat row (v1.5 UI 3, v1.6.1 photo thumbnails): hairline-divided row
 * inside a GroupedCard — pin marker, title, muted notebook dot + updated meta,
 * excerpt, attached private photo thumbnails (tap for full size, rendered
 * OUTSIDE the edit Pressable so buttons never nest), and a trailing pin toggle.
 */
export function NoteCard({
  note,
  todayIso,
  pending,
  notebook,
  divider = false,
  onOpenPhoto,
  onEdit,
  onTogglePin,
}: NoteCardProps) {
  const excerpt = getNoteExcerpt(note.body, 120);
  const updatedLabel = getNoteUpdatedLabel(note.updated_at, todayIso);
  const photoPaths = getNotePhotoPaths(note);

  return (
    <View className={cn("px-4 py-3", divider && "border-t border-border")}>
      <View className="flex-row items-start">
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit note ${note.title}`}
          className="flex-1 active:opacity-70"
        >
          <View className="flex-row items-center">
            {note.pinned ? (
              <View className="mr-1.5">
                <Ionicons name="pin" size={12} color={keepwellTokens.colors.primary} />
              </View>
            ) : null}
            <Text className="flex-1 font-inter-medium text-sm text-text-primary" numberOfLines={1}>
              {note.title}
            </Text>
          </View>
          <View className="mt-0.5 flex-row items-center">
            {notebook ? (
              <>
                <View
                  className="mr-1.5 h-2 w-2 rounded-full"
                  style={{ backgroundColor: getNotebookColorHex(notebook.color) }}
                />
                <Text
                  className="font-inter-regular text-[11px] text-text-secondary"
                  numberOfLines={1}
                  style={{ maxWidth: 120 }}
                >
                  {notebook.title}
                </Text>
                <Text className="mx-1 font-inter-regular text-[11px] text-text-secondary">·</Text>
              </>
            ) : null}
            <Text className="font-inter-regular text-[11px] text-text-secondary">
              {updatedLabel}
            </Text>
          </View>
          {excerpt ? (
            <Text
              className="mt-1 font-inter-regular text-xs text-text-secondary"
              numberOfLines={2}
            >
              {excerpt}
            </Text>
          ) : null}
        </Pressable>

        <Pressable
          onPress={onTogglePin}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
          hitSlop={8}
          className="ml-2 h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary"
        >
          {pending ? (
            <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
          ) : (
            <Ionicons
              name={note.pinned ? "pin" : "pin-outline"}
              size={15}
              color={
                note.pinned ? keepwellTokens.colors.primary : keepwellTokens.colors.textSecondary
              }
            />
          )}
        </Pressable>
      </View>

      {photoPaths.length > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-2">
          {photoPaths.map((path) => (
            <NotePhotoThumb
              key={path}
              photoPath={path}
              size={56}
              onPress={onOpenPhoto ? () => onOpenPhoto(path) : undefined}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
