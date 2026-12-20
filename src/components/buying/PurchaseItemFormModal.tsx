import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  PURCHASE_CATEGORY_OPTIONS,
  getDefaultTaxExempt,
  type PurchaseDraftInput,
} from "@/lib/purchaseRules";
import { hearthTokens } from "@/theme/tokens";
import type {
  ConsumableRow,
  PurchaseItemCategory,
  PurchaseItemRow,
} from "@/types/contracts";

export type PurchaseItemFormModalProps = {
  visible: boolean;
  /** Existing item when editing; null when adding a new planned purchase. */
  item: PurchaseItemRow | null;
  supplies: ConsumableRow[];
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (draft: PurchaseDraftInput) => void;
};

/** Add / Edit purchase bottom-sheet modal (opened inside the Budget tab). */
export function PurchaseItemFormModal({
  visible,
  item,
  supplies,
  saving,
  error,
  onClose,
  onSubmit,
}: PurchaseItemFormModalProps) {
  const insets = useSafeAreaInsets();

  const [name, setName] = useState("");
  const [category, setCategory] = useState<PurchaseItemCategory>("grocery");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [storeLocation, setStoreLocation] = useState("");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [taxExempt, setTaxExempt] = useState(true);
  const [linkedSupplyId, setLinkedSupplyId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (item) {
      setName(item.name);
      setCategory(item.category);
      setQuantity(String(item.quantity));
      setUnit(item.unit ?? "");
      setStoreLocation(item.store_location ?? "");
      setEstimatedPrice(item.estimated_price != null ? String(item.estimated_price) : "");
      setNotes(item.notes ?? "");
      setTaxExempt(item.tax_exempt);
      setLinkedSupplyId(item.linked_supply_id);
    } else {
      setName("");
      setCategory("grocery");
      setQuantity("1");
      setUnit("");
      setStoreLocation("");
      setEstimatedPrice("");
      setNotes("");
      setTaxExempt(true);
      setLinkedSupplyId(null);
    }
  }, [visible, item?.id]);

  const handleCategoryChange = (next: PurchaseItemCategory) => {
    setCategory(next);
    setTaxExempt(getDefaultTaxExempt(next));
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
      taxExempt,
      linkedSupplyId,
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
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
              <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {error ? <InlineError message={error} className="mb-2" /> : null}

            <QuickTextField
              label="Item name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Bananas"
              required
              editable={!saving}
            />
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

            <QuickToggleRow
              label="Tax-exempt"
              description="Basic groceries are tax-exempt in Canada."
              value={taxExempt}
              onChange={setTaxExempt}
              disabled={saving}
            />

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

            <QuickSaveButton
              label={item ? "Save changes" : "Add to Buying list"}
              saving={saving}
              onPress={handleSubmit}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
