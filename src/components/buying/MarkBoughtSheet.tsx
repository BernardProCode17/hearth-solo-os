import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { QuickTextField, QuickToggleRow } from "@/components/quick-create/FormControls";
import { InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { calculatePurchaseLineTotals, type BoughtDraftInput } from "@/lib/purchaseRules";
import type { TaxSettings } from "@/lib/taxPresets";
import { keepwellTokens } from "@/theme/tokens";
import type { ConsumableRow, PurchaseItemRow } from "@/types/contracts";

export type MarkBoughtSheetProps = {
  item: PurchaseItemRow | null;
  supplies: ConsumableRow[];
  taxSettings: TaxSettings;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (draft: BoughtDraftInput) => void;
};

/**
 * "Mark bought" confirm sheet: prefilled with the estimated price & store,
 * lets the user enter the final actual price/quantity, optionally log the
 * purchase to Expenses (default on) and — only when the user turns on "Add to
 * Supplies inventory" (default OFF, v1.6.1) — restock/create a Supply.
 */
export function MarkBoughtSheet({
  item,
  supplies,
  taxSettings,
  saving,
  error,
  onClose,
  onConfirm,
}: MarkBoughtSheetProps) {
  const insets = useSafeAreaInsets();
  const [actualPrice, setActualPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [logExpense, setLogExpense] = useState(true);
  /** Explicit opt-in to touching Supplies (default OFF). */
  const [addToSupplies, setAddToSupplies] = useState(false);
  /** null = automatic Supplies sync (match by name or create a new supply). */
  const [supplyId, setSupplyId] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setActualPrice(item.estimated_price != null ? item.estimated_price.toFixed(2) : "");
    setQuantity(String(item.quantity));
    setLogExpense(true);
    setAddToSupplies(false);
    setSupplyId(item.linked_supply_id);
  }, [item?.id]);

  const parsedPrice = (() => {
    if (!item) return 0;
    const cleaned = actualPrice.trim().replace(/[$,\s]/g, "");
    if (cleaned.length === 0) return item.estimated_price ?? 0;
    const value = Number(cleaned);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  })();
  const parsedQuantity = (() => {
    const value = Number(quantity.trim().replace(/,/g, ""));
    if (!item) return 1;
    return Number.isFinite(value) && value > 0 ? value : item.quantity;
  })();

  if (!item) return null;

  const preview = calculatePurchaseLineTotals(
    parsedPrice,
    parsedQuantity,
    item.tax_exempt,
    taxSettings,
  );

  const handleConfirm = () => {
    onConfirm({
      actualPrice,
      quantity,
      logExpense,
      addToSupplies,
      supplyId,
    });
  };

  const displayError = error;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        className="flex-1 justify-end"
        behavior={MODAL_KAV_BEHAVIOR}
        style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
      >
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close mark bought sheet"
          className="absolute inset-0"
        />
        <View
          className="max-h-[90%] overflow-hidden rounded-t-3xl bg-surface"
          style={{ paddingBottom: insets.bottom + 20 }}
        >
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-10 rounded-full bg-border-strong" />
          </View>
          <View className="flex-row items-center px-4 pb-2 pt-3">
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">Mark bought</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close mark bought sheet"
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
            <Text className="font-inter-semibold text-base text-text-primary">{item.name}</Text>
            {item.store_location ? (
              <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                {item.store_location}
              </Text>
            ) : null}

            <View className="mt-3 flex-row rounded-2xl border border-border bg-surface-secondary px-3 py-2.5">
              <View className="flex-1">
                <Text className="font-inter-medium text-xs text-text-secondary">Subtotal</Text>
                <Text className="mt-0.5 font-inter-bold text-sm text-text-primary">
                  {formatCAD(preview.subtotal)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="font-inter-medium text-xs text-text-secondary">Tax</Text>
                <Text className="mt-0.5 font-inter-bold text-sm text-text-primary">
                  {formatCAD(preview.tax)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="font-inter-medium text-xs text-text-secondary">Total</Text>
                <Text className="mt-0.5 font-inter-bold text-sm text-text-primary">
                  {formatCAD(preview.total)}
                </Text>
              </View>
            </View>

            {displayError ? <InlineError message={displayError} className="mt-3" /> : null}

            <View className="flex-row gap-3">
              <View className="flex-1">
                <QuickTextField
                  label="Actual price per unit"
                  value={actualPrice}
                  onChangeText={setActualPrice}
                  placeholder="e.g. 4.99"
                  keyboardType="decimal-pad"
                  editable={!saving}
                />
              </View>
              <View className="flex-1">
                <QuickTextField
                  label="Quantity"
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder="1"
                  keyboardType="decimal-pad"
                  editable={!saving}
                />
              </View>
            </View>

            <QuickToggleRow
              label="Add to Expenses"
              description={`Logs a ${formatCAD(preview.total)} expense to Budget.`}
              value={logExpense}
              onChange={setLogExpense}
              disabled={saving}
            />

            <QuickToggleRow
              label="Add to Supplies inventory"
              description="Restocks a supply or creates one with the bought quantity and last price. Off by default."
              value={addToSupplies}
              onChange={setAddToSupplies}
              disabled={saving}
            />

            {addToSupplies ? (
              <>
                <Text className="mt-3 font-inter-medium text-sm text-text-secondary">
                  Supply to update
                </Text>
                <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                  Pick a supply to restock, or let Keepwell OS match by name / create one.
                </Text>
                <View className="mt-2 flex-row flex-wrap gap-2.5">
                  <Pressable
                    onPress={() => setSupplyId(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Auto match or create supply"
                    accessibilityState={{ selected: supplyId === null }}
                    className={cn(
                      "rounded-full border px-3.5 py-2 active:opacity-80",
                      supplyId === null
                        ? "border-primary bg-primary-soft"
                        : "border-border bg-surface",
                    )}
                  >
                    <Text
                      className={cn(
                        "font-inter-semibold text-sm",
                        supplyId === null ? "text-primary" : "text-text-secondary",
                      )}
                    >
                      Auto (match or create)
                    </Text>
                  </Pressable>
                  {supplies.map((supply) => {
                    const selected = supplyId === supply.id;
                    return (
                      <Pressable
                        key={supply.id}
                        onPress={() => setSupplyId(supply.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Restock ${supply.name}`}
                        accessibilityState={{ selected }}
                        className={cn(
                          "rounded-full border px-3.5 py-2 active:opacity-80",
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
              </>
            ) : null}

            <View className="mt-5 flex-row gap-3">
              <Pressable
                onPress={onClose}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                className="flex-1 items-center justify-center rounded-xl border border-border-strong bg-surface px-4 py-3 active:opacity-80"
              >
                <Text className="font-inter-semibold text-base text-text-primary">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirm}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Confirm mark bought"
                className={cn(
                  "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80",
                  saving && "opacity-70",
                )}
              >
                {saving ? (
                  <ActivityIndicator color={keepwellTokens.colors.surface} />
                ) : (
                  <Text className="font-inter-semibold text-base text-white">Mark bought</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
