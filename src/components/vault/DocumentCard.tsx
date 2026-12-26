import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import {
  formatFileSize,
  getDocumentTypeLabel,
  getDocumentUpdatedLabel,
  isPendingStoragePath,
} from "@/lib/vaultRules";
import { keepwellTokens } from "@/theme/tokens";
import type { DocumentRow, DocumentType, IsoDate } from "@/types/contracts";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const TYPE_ICON: Partial<Record<DocumentType, IoniconName>> = {
  id: "card-outline",
  lease: "document-text-outline",
  insurance: "shield-checkmark-outline",
  medical: "medkit-outline",
  pet: "paw-outline",
  warranty: "ribbon-outline",
  tax: "calculator-outline",
  passport: "book-outline",
  drivers_licence: "car-outline",
  birth_certificate: "ribbon-outline",
  marriage_certificate: "heart-outline",
  citizenship: "flag-outline",
  immigration: "airplane-outline",
  health_card: "medkit-outline",
  benefits: "cash-outline",
  pension: "wallet-outline",
  employment: "briefcase-outline",
  education: "school-outline",
  vehicle_registration: "car-sport-outline",
  utility_bill: "flash-outline",
  bank_statement: "receipt-outline",
  mortgage: "home-outline",
  tenancy: "key-outline",
  council_tax: "business-outline",
  other: "document-attach-outline",
};

export type DocumentCardProps = {
  document: DocumentRow;
  todayIso: IsoDate;
  pending: boolean;
  opening: boolean;
  confirmDelete: boolean;
  /** Draw the hairline top divider (false for the first row in a GroupedCard). */
  divider?: boolean;
  onOpen: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
};

/**
 * Vault document flat row (v1.5 UI 3): hairline-divided row inside a
 * GroupedCard — soft type icon circle, title, middot meta (Type · updated ·
 * size), notes, trailing Open (signed URL) + Delete icon buttons, and a
 * compact two-step delete confirm under the row.
 */
export function DocumentCard({
  document,
  todayIso,
  pending,
  opening,
  confirmDelete,
  divider = false,
  onOpen,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: DocumentCardProps) {
  const isPendingFile = isPendingStoragePath(document.storage_path);
  const sizeLabel = formatFileSize(document.size_bytes);
  const updatedLabel = getDocumentUpdatedLabel(document.updated_at, todayIso);
  const icon = TYPE_ICON[document.doc_type] ?? "document-attach-outline";
  const metaParts = [
    getDocumentTypeLabel(document.doc_type),
    isPendingFile ? "No file yet" : updatedLabel,
    !isPendingFile ? sizeLabel : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <View className={cn("px-4 py-3", divider && "border-t border-border")}>
      <View className="flex-row items-center">
        <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
          <Ionicons name={icon} size={15} color={keepwellTokens.colors.primary} />
        </View>
        <View className="flex-1 pr-2">
          <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
            {document.title}
          </Text>
          <Text
            className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
            numberOfLines={1}
          >
            {metaParts.join(" · ")}
          </Text>
        </View>

        {!confirmDelete ? (
          <>
            {!isPendingFile ? (
              <Pressable
                onPress={onOpen}
                disabled={pending || opening}
                accessibilityRole="button"
                accessibilityLabel={`Open ${document.title}`}
                hitSlop={8}
                className={cn(
                  "h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary",
                  (pending || opening) && "opacity-60",
                )}
              >
                {opening ? (
                  <ActivityIndicator size="small" color={keepwellTokens.colors.primary} />
                ) : (
                  <Ionicons
                    name="open-outline"
                    size={15}
                    color={keepwellTokens.colors.primary}
                  />
                )}
              </Pressable>
            ) : null}
            <Pressable
              onPress={onRequestDelete}
              disabled={pending || opening}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${document.title}`}
              hitSlop={8}
              className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary"
            >
              <Ionicons
                name="trash-outline"
                size={15}
                color={keepwellTokens.colors.textSecondary}
              />
            </Pressable>
          </>
        ) : null}
      </View>

      {document.notes ? (
        <Text
          className="mt-1 font-inter-regular text-xs text-text-secondary"
          numberOfLines={2}
        >
          {document.notes}
        </Text>
      ) : null}

      {confirmDelete ? (
        <View className="mt-2 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
          <Text className="flex-1 font-inter-medium text-xs text-error">
            Delete this document?
          </Text>
          <Pressable
            onPress={onCancelDelete}
            disabled={pending}
            accessibilityRole="button"
            accessibilityLabel="Keep document"
            hitSlop={6}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
          >
            <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
          </Pressable>
          <Pressable
            onPress={onConfirmDelete}
            disabled={pending}
            accessibilityRole="button"
            accessibilityLabel="Confirm delete document"
            className={cn(
              "flex-row items-center rounded-lg bg-error px-3 py-1.5 active:opacity-80",
              pending && "opacity-70",
            )}
          >
            {pending ? (
              <ActivityIndicator size="small" color={keepwellTokens.colors.surface} />
            ) : (
              <Text className="font-inter-semibold text-xs text-white">Delete</Text>
            )}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
