import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickSaveButton, QuickTextField } from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { InlineError } from "@/components/ui";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  PURCHASE_LIST_TYPE_OPTIONS,
  validatePurchaseListDraft,
  type PurchaseListPayload,
} from "@/lib/purchaseRules";
import { hearthTokens } from "@/theme/tokens";
import type { PurchaseListRow, PurchaseListType } from "@/types/contracts";

export type PurchaseListFormModalProps = {
  visible: boolean;
  /** Existing list when editing; null to create a new Purchase List. */
  list: PurchaseListRow | null;
  onClose: () => void;
  onSubmit: (payload: PurchaseListPayload, listId: string | null) => Promise<void>;
};

/** Create / Edit Purchase List bottom-sheet modal (Supplies → Purchase List). */
export function PurchaseListFormModal({
  visible,
  list,
  onClose,
  onSubmit,
}: PurchaseListFormModalProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [listType, setListType] = useState<PurchaseListType>("grocery");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(list?.name ?? "");
    setListType(list?.list_type ?? "grocery");
    setNotes(list?.notes ?? "");
    setError(null);
    setSaving(false);
  }, [visible, list?.id, list?.updated_at]);

  const handleSubmit = async () => {
    if (saving) return;
    const validated = validatePurchaseListDraft({ name, listType, notes });
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, list?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this list.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={MODAL_KAV_BEHAVIOR}
        style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close purchase list form"
          className="absolute inset-0"
        />
        <View
          className="max-h-[90%] overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">
              {list ? "Edit purchase list" : "New purchase list"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close purchase list form"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={KEYBOARD_DISMISS_MODE}
            showsVerticalScrollIndicator={false}
          >
            {error ? <InlineError message={error} className="mb-2" /> : null}

            <QuickTextField
              label="List name"
              value={name}
              onChangeText={(value) => {
                setName(value);
                setError(null);
              }}
              placeholder="e.g. Weekly Groceries, Apartment Setup"
              required
              editable={!saving}
            />

            <OptionChipGroup
              label="List type"
              options={PURCHASE_LIST_TYPE_OPTIONS}
              value={listType}
              onChange={(value) => {
                setListType(value);
                setError(null);
              }}
              disabled={saving}
            />
            <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
              Items added inside this list default to a matching category (you can still pick any
              other category).
            </Text>

            <QuickTextField
              label="Notes (optional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="e.g. Costco run before the weekend"
              multiline
              editable={!saving}
            />

            <QuickSaveButton
              label={list ? "Save changes" : "Create list"}
              saving={saving}
              onPress={handleSubmit}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}