import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  formatFileSize,
  getDocumentTypeLabel,
  getDocumentUpdatedLabel,
  isPendingStoragePath,
} from "@/lib/vaultRules";
import { hearthTokens } from "@/theme/tokens";
import type { DocumentRow, DocumentType, IsoDate } from "@/types/contracts";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const TYPE_ICON: Record<DocumentType, IoniconName> = {
  id: "card-outline",
  lease: "document-text-outline",
  insurance: "shield-checkmark-outline",
  medical: "medkit-outline",
  pet: "paw-outline",
  warranty: "ribbon-outline",
  tax: "calculator-outline",
  other: "document-attach-outline",
};

export type DocumentCardProps = {
  document: DocumentRow;
  todayIso: IsoDate;
  pending: boolean;
  opening: boolean;
  confirmDelete: boolean;
  onOpen: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
};

/**
 * Vault document card (#5): type badge, title, notes, updated/size meta,
 * Open (signed URL) for uploaded files, and two-step Delete.
 */
export function DocumentCard({
  document,
  todayIso,
  pending,
  opening,
  confirmDelete,
  onOpen,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: DocumentCardProps) {
  const isPendingFile = isPendingStoragePath(document.storage_path);
  const sizeLabel = formatFileSize(document.size_bytes);
  const updatedLabel = getDocumentUpdatedLabel(document.updated_at, todayIso);
  const icon = TYPE_ICON[document.doc_type];

  return (
    <View className="rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-start">
        <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-primary-soft">
          <Ionicons name={icon} size={20} color={hearthTokens.colors.primary} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-semibold text-base text-text-primary" numberOfLines={1}>
            {document.title}
          </Text>
          <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
            <Badge label={getDocumentTypeLabel(document.doc_type)} tone="primary" />
            {isPendingFile ? <Badge label="No file yet" tone="neutral" /> : null}
            <Text className="font-inter-regular text-xs text-text-secondary">{updatedLabel}</Text>
            {!isPendingFile && sizeLabel ? (
              <Text className="font-inter-regular text-xs text-text-secondary">{sizeLabel}</Text>
            ) : null}
          </View>
          {document.notes ? (
            <Text
              className="mt-1.5 font-inter-regular text-sm text-text-secondary"
              numberOfLines={2}
            >
              {document.notes}
            </Text>
          ) : null}
        </View>
      </View>

      <View className="mt-3 flex-row items-center justify-end gap-2 border-t border-border pt-3">
        {confirmDelete ? (
          <>
            <Text className="mr-auto font-inter-medium text-xs text-error">
              Delete this document?
            </Text>
            <Pressable
              onPress={onCancelDelete}
              disabled={pending}
              accessibilityRole="button"
              accessibilityLabel="Keep document"
              hitSlop={6}
              className="rounded-xl border border-border-strong bg-surface px-3 py-1.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
            </Pressable>
            <Pressable
              onPress={onConfirmDelete}
              disabled={pending}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete document"
              className={cn(
                "flex-row items-center rounded-xl border border-error bg-error-soft px-3 py-1.5 active:opacity-80",
                pending && "opacity-70",
              )}
            >
              {pending ? (
                <ActivityIndicator size="small" color={hearthTokens.colors.error} />
              ) : (
                <Text className="font-inter-semibold text-xs text-error">Delete</Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            {!isPendingFile ? (
              <Pressable
                onPress={onOpen}
                disabled={pending || opening}
                accessibilityRole="button"
                accessibilityLabel={`Open ${document.title}`}
                hitSlop={6}
                className={cn(
                  "flex-row items-center rounded-xl border border-primary bg-primary-soft px-3 py-1.5 active:opacity-80",
                  (pending || opening) && "opacity-60",
                )}
              >
                {opening ? (
                  <ActivityIndicator size="small" color={hearthTokens.colors.primary} />
                ) : (
                  <>
                    <Ionicons
                      name="open-outline"
                      size={14}
                      color={hearthTokens.colors.primary}
                    />
                    <Text className="ml-1 font-inter-semibold text-xs text-primary">Open</Text>
                  </>
                )}
              </Pressable>
            ) : null}
            <Pressable
              onPress={onRequestDelete}
              disabled={pending || opening}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${document.title}`}
              hitSlop={6}
              className="flex-row items-center rounded-xl border border-border bg-surface px-3 py-1.5 active:opacity-80"
            >
              <Ionicons
                name="trash-outline"
                size={14}
                color={hearthTokens.colors.textSecondary}
              />
              <Text className="ml-1 font-inter-semibold text-xs text-text-secondary">Delete</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}
