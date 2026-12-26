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

import {
  QuickChoiceRow,
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { CalendarDateField, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  PURCHASE_CATEGORY_OPTIONS,
  getPurchaseHistorySuggestions,
  type PurchaseDraftInput,
  type PurchaseHistorySuggestion,
} from "@/lib/purchaseRules";
import { keepwellTokens } from "@/theme/tokens";
import type {
  ConsumableRow,
  PurchaseItemCategory,
  PurchaseItemRow,
  PurchaseListRow,
} from "@/types/contracts";

export type PurchaseItemFormModalProps = {
  visible: boolean;
  /** Existing item when editing; null when adding a new planned purchase. */
  item: PurchaseItemRow | null;
  supplies: ConsumableRow[];
  /** User-created Purchase Lists for the "Attach to list" field. */
  lists: PurchaseListRow[];
  /** Bought history used for the item-name autocomplete suggestions. */
  historyItems: PurchaseItemRow[];
  /** Preselected list when adding an item inside a list (Supplies → Purchase List). */
  defaultListId?: string | null;
  /** Default category when adding inside a list (e.g. grocery list → Grocery). */
  defaultCategory?: PurchaseItemCategory;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (draft: PurchaseDraftInput) => void;
  /** Optional delete action shown while editing (two-step confirm). */
  onDelete?: () => void;
  /** True while the delete request is in flight. */
  deleting?: boolean;
};

/** Add / Edit purchase bottom-sheet modal (Budget → Purchases and Supplies → Purchase List). */
export function PurchaseItemFormModal({
  visible,
  item,
  supplies,
  lists,
  historyItems,
  defaultListId = null,
  defaultCategory,
  saving,
  error,
  onClose,
  onSubmit,
  onDelete,
  deleting = false,
}: PurchaseItemFormModalProps) {
  const insets = useSafeAreaInsets();

  const [name, setName] = useState("");
  const [category, setCategory] = useState<PurchaseItemCategory>("grocery");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [storeLocation, setStoreLocation] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [linkedSupplyId, setLinkedSupplyId] = useState<string | null>(null);
  /** v1.7.1: create-mode "Also create a Supply" toggle (default OFF). */
  const [createSupply, setCreateSupply] = useState(false);
  const [plannedDate, setPlannedDate] = useState("");
  const [listId, setListId] = useState<string | null>(null);
  const [newListName, setNewListName] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const suggestions = showSuggestions
    ? getPurchaseHistorySuggestions(historyItems, name, 5)
    : [];

  const applySuggestion = (suggestion: PurchaseHistorySuggestion) => {
    setName(suggestion.name);
    setCategory(suggestion.category);
    setUnit(suggestion.unit ?? "");
    setStoreLocation(suggestion.storeLocation ?? "");
    setQuantity(String(suggestion.quantity));
    setEstimatedPrice(suggestion.actualPrice != null ? String(suggestion.actualPrice) : "");
    setShowSuggestions(false);
  };

  useEffect(() => {
    if (!visible) return;
    setShowSuggestions(false);
    setConfirmDelete(false);
    if (item) {
      setName(item.name);
      setCategory(item.category);
      setQuantity(String(item.quantity));
      setUnit(item.unit ?? "");
      setStoreLocation(item.store_location ?? "");
      setEstimatedPrice(item.estimated_price != null ? String(item.estimated_price) : "");
      setNotes(item.notes ?? "");
      setLinkedSupplyId(item.linked_supply_id);
      setPlannedDate(item.planned_date ?? "");
      setListId(item.list_id);
      setNewListName("");
      setCreateSupply(false);
    } else {
      const initialCategory = defaultCategory ?? "grocery";
      setName("");
      setCategory(initialCategory);
      setQuantity("1");
      setUnit("");
      setStoreLocation("");
      setEstimatedPrice("");
      setNotes("");
      setLinkedSupplyId(null);
      setPlannedDate("");
      setListId(defaultListId);
      setNewListName("");
      setCreateSupply(false);
    }
  }, [visible, item?.id, defaultListId, defaultCategory]);

  const handleCategoryChange = (next: PurchaseItemCategory) => {
    setCategory(next);
  };

  const handleSubmit = () => {
    onSubmit({
      name,
      category,
      quantity,
      unit,
      storeLocation,
      estimatedPrice,
      notes,
      linkedSupplyId,
      plannedDate,
      listId,
      newListName,
      createSupply,
    });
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
          accessibilityLabel="Close purchase form"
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
              {item ? "Edit purchase" : "Add planned purchase"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close purchase form"
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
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
              label="Item name"
              value={name}
              onChangeText={(value) => {
                setName(value);
                setShowSuggestions(true);
              }}
              placeholder="e.g. Bananas"
              required
              editable={!saving}
            />

            {suggestions.length > 0 ? (
              <View className="mt-1.5 gap-1.5">
                <Text className="font-inter-medium text-xs text-text-secondary">
                  From purchase history — tap to prefill
                </Text>
                {suggestions.map((suggestion) => (
                  <Pressable
                    key={suggestion.name}
                    onPress={() => applySuggestion(suggestion)}
                    accessibilityRole="button"
                    accessibilityLabel={`Use history item ${suggestion.name}`}
                    className="flex-row items-center justify-between rounded-xl border border-border bg-surface-secondary px-3 py-2 active:opacity-80"
                  >
                    <View className="flex-1 pr-2">
                      <Text
                        className="font-inter-semibold text-sm text-text-primary"
                        numberOfLines={1}
                      >
                        {suggestion.name}
                      </Text>
                      <Text
                        className="font-inter-regular text-xs text-text-secondary"
                        numberOfLines={1}
                      >
                        {[
                          suggestion.storeLocation,
                          suggestion.actualPrice != null
                            ? formatCAD(suggestion.actualPrice)
                            : null,
                          `${suggestion.quantity}${suggestion.unit ? ` ${suggestion.unit}` : ""}`,
                        ]
                          .filter((part) => Boolean(part))
                          .join(" · ")}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <QuickChoiceRow
              label="Category"
              options={PURCHASE_CATEGORY_OPTIONS}
              value={category}
              onChange={handleCategoryChange}
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <QuickTextField
                  label="Quantity"
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder="1"
                  keyboardType="decimal-pad"
                  required
                  editable={!saving}
                />
              </View>
              <View className="flex-1">
                <QuickTextField
                  label="Unit (optional)"
                  value={unit}
                  onChangeText={setUnit}
                  placeholder="pack, kg, L"
                  autoCapitalize="none"
                  editable={!saving}
                />
              </View>
            </View>

            <QuickTextField
              label="Store / location (optional)"
              value={storeLocation}
              onChangeText={setStoreLocation}
              placeholder="e.g. Save-On Foods"
              editable={!saving}
            />
            <QuickTextField
              label="Estimated price per unit (optional)"
              value={estimatedPrice}
              onChangeText={setEstimatedPrice}
              placeholder="e.g. 4.99"
              keyboardType="decimal-pad"
              editable={!saving}
            />

            <CalendarDateField
              label="Target / purchase date (optional)"
              value={plannedDate}
              onChange={setPlannedDate}
              placeholder="Pick a target date"
              disabled={saving}
              helperText="Shown as a subtle badge on planned purchase cards."
            />

            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Attach to list (optional)
            </Text>
            <View className="mt-2 flex-row flex-wrap gap-2">
              <Pressable
                onPress={() => {
                  setListId(null);
                  setNewListName("");
                }}
                accessibilityRole="button"
                accessibilityLabel="No purchase list"
                accessibilityState={{ selected: listId === null && newListName.trim().length === 0 }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 active:opacity-80",
                  listId === null && newListName.trim().length === 0
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface",
                )}
              >
                <Text
                  className={cn(
                    "font-inter-semibold text-sm",
                    listId === null && newListName.trim().length === 0
                      ? "text-primary"
                      : "text-text-secondary",
                  )}
                >
                  None
                </Text>
              </Pressable>
              {lists.map((list) => {
                const selected = listId === list.id && newListName.trim().length === 0;
                return (
                  <Pressable
                    key={list.id}
                    onPress={() => {
                      setListId(list.id);
                      setNewListName("");
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Attach to list ${list.name}`}
                    accessibilityState={{ selected }}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 active:opacity-80",
                      selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                    )}
                  >
                    <Text
                      className={cn(
                        "font-inter-semibold text-sm",
                        selected ? "text-primary" : "text-text-secondary",
                      )}
                    >
                      {list.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <QuickTextField
              label="Or type a new list name (optional)"
              value={newListName}
              onChangeText={(value) => {
                setNewListName(value);
                if (value.trim().length > 0) setListId(null);
              }}
              placeholder="e.g. Costco Run"
              editable={!saving}
            />
            <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
              Typing a new name creates that list — its type defaults from this item&apos;s
              category.
            </Text>

            <QuickTextField
              label="Notes (optional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="Brand, size, or reminders"
              multiline
              editable={!saving}
            />

            <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
              Link a Supply (optional)
            </Text>
            <View className="mt-2 flex-row flex-wrap gap-2">
              <Pressable
                onPress={() => setLinkedSupplyId(null)}
                accessibilityRole="button"
                accessibilityLabel="No linked supply"
                accessibilityState={{ selected: linkedSupplyId === null }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 active:opacity-80",
                  linkedSupplyId === null
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface",
                )}
              >
                <Text
                  className={cn(
                    "font-inter-semibold text-sm",
                    linkedSupplyId === null ? "text-primary" : "text-text-secondary",
                  )}
                >
                  None
                </Text>
              </Pressable>
              {supplies.map((supply) => {
                const selected = linkedSupplyId === supply.id;
                return (
                  <Pressable
                    key={supply.id}
                    onPress={() => setLinkedSupplyId(supply.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Link ${supply.name}`}
                    accessibilityState={{ selected }}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 active:opacity-80",
                      selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                    )}
                  >
                    <Text
                      className={cn(
                        "font-inter-semibold text-sm",
                        selected ? "text-primary" : "text-text-secondary",
                      )}
                    >
                      {supply.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {item === null ? (
              <QuickToggleRow
                label="Also create a Supply"
                description="Adds this item to Supplies inventory and links the two — existing supplies with the same name are linked instead of duplicated."
                value={createSupply}
                onChange={setCreateSupply}
                disabled={saving}
              />
            ) : null}

            <QuickSaveButton
              label={item ? "Save changes" : "Add to Buying list"}
              saving={saving}
              onPress={handleSubmit}
            />

            {item && onDelete ? (
              confirmDelete ? (
                <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-error bg-error-soft px-3 py-2">
                  <Text className="flex-1 font-inter-medium text-xs text-error">
                    Delete this item?
                  </Text>
                  <Pressable
                    onPress={() => setConfirmDelete(false)}
                    disabled={deleting}
                    accessibilityRole="button"
                    accessibilityLabel="Keep item"
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                  </Pressable>
                  <Pressable
                    onPress={onDelete}
                    disabled={deleting || saving}
                    accessibilityRole="button"
                    accessibilityLabel="Confirm delete item"
                    className="rounded-lg bg-error px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-white">
                      {deleting ? "Deleting…" : "Delete"}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => setConfirmDelete(true)}
                  disabled={saving || deleting}
                  accessibilityRole="button"
                  accessibilityLabel="Delete item"
                  hitSlop={6}
                  className="mt-2 self-center py-2 active:opacity-70"
                >
                  <Text className="font-inter-semibold text-sm text-error">Delete item</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
