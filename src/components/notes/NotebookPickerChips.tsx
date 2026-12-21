import { Pressable, Text, View } from "react-native";

import { cn } from "@/lib/cn";
import { getNotebookColorHex, type NotebookLike } from "@/lib/noteRules";

export type NotebookPickerChipsProps = {
  notebooks: NotebookLike[];
  /** Selected notebook id, or null for "Single note". */
  selectedId: string | null;
  onSelect: (notebookId: string | null) => void;
  label?: string;
  /** Show the "Single note" (no notebook) chip. Default true. */
  includeNone?: boolean;
  disabled?: boolean;
};

/**
 * Colour-dot chip picker for choosing a note's notebook (or Single note).
 * Shared by the inline note editor and the Quick Create note form (v1.3.1).
 */
export function NotebookPickerChips({
  notebooks,
  selectedId,
  onSelect,
  label = "Notebook",
  includeNone = true,
  disabled = false,
}: NotebookPickerChipsProps) {
  if (notebooks.length === 0 && !includeNone) return null;

  return (
    <View className="mb-3">
      <Text className="mb-1.5 font-inter-medium text-sm text-text-secondary">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {includeNone ? (
          <Pressable
            onPress={() => onSelect(null)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedId === null }}
            accessibilityLabel="Single note (no notebook)"
            className={cn(
              "rounded-full border px-3 py-1.5 active:opacity-80",
              selectedId === null
                ? "border-primary bg-primary-soft"
                : "border-border bg-surface",
              disabled && "opacity-60",
            )}
          >
            <Text
              className={cn(
                "font-inter-semibold text-sm",
                selectedId === null ? "text-primary" : "text-text-secondary",
              )}
            >
              Single note
            </Text>
          </Pressable>
        ) : null}

        {notebooks.map((notebook) => {
          const selected = selectedId === notebook.id;
          return (
            <Pressable
              key={notebook.id}
              onPress={() => onSelect(notebook.id)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`Notebook ${notebook.title}`}
              className={cn(
                "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                disabled && "opacity-60",
              )}
            >
              <View
                className="mr-1.5 h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: getNotebookColorHex(notebook.color) }}
              />
              <Text
                className={cn(
                  "max-w-[150px] font-inter-semibold text-sm",
                  selected ? "text-primary" : "text-text-secondary",
                )}
                numberOfLines={1}
              >
                {notebook.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
