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
  QuickSaveButton,
  QuickTextField,
  QuickToggleRow,
} from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import {
  FILL_LEVEL_PRESETS,
  buildSupplyItemDraft,
  getFillLevelFraction,
  getFillLevelLabel,
  getFillLevelStatus,
  getSupplyCategoryOptions,
  validateSupplyItemDraft,
  type SupplyItemDraftInput,
  type SupplyItemPayload,
} from "@/lib/supplyRules";
import { hearthTokens } from "@/theme/tokens";
import type { ConsumableRow } from "@/types/contracts";

export type SupplyItemFormModalProps = {
  visible: boolean;
  /** Existing supply when editing; null to add an inventory item. */
  item: ConsumableRow | null;
  onClose: () => void;
  onSubmit: (payload: SupplyItemPayload, itemId: string | null) => Promise<void>;
  onDelete?: (item: ConsumableRow) => Promise<void>;
};

/** Add / Edit household inventory item bottom-sheet (Supplies → Inventory). */
export function SupplyItemFormModal({
  visible,
  item,
  onClose,
  onSubmit,
  onDelete,
}: SupplyItemFormModalProps) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<SupplyItemDraftInput>(() => buildSupplyItemDraft(item));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(buildSupplyItemDraft(item));
    setError(null);
    setSaving(false);
    setDeleting(false);
    setConfirmDelete(false);
  }, [visible, item?.id, item?.updated_at]);

  const update = <K extends keyof SupplyItemDraftInput>(key: K, value: SupplyItemDraftInput[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const busy = saving || deleting;

  // Live fill-level preview (only meaningful while trackFillLevel is on).
  const fillPctDraft = /^\d{1,3}$/.test(draft.fillLevelPct.trim())
    ? Number(draft.fillLevelPct.trim())
    : null;
  const fillPreviewInput = {
    track_fill_level: draft.trackFillLevel,
    fill_level_pct: fillPctDraft !== null && fillPctDraft <= 100 ? fillPctDraft : null,
  };
  const fillPreviewStatus = getFillLevelStatus(fillPreviewInput);
  const fillPreviewLabel = getFillLevelLabel(fillPreviewInput);
  const fillPreviewFraction = getFillLevelFraction(fillPreviewInput);
  const fillPreviewColor =
    fillPreviewStatus === "empty"
      ? hearthTokens.colors.error
      : fillPreviewStatus === "low"
        ? hearthTokens.colors.warning
        : hearthTokens.colors.primary;

  const handleSubmit = async () => {
    if (busy) return;
    const validated = validateSupplyItemDraft(draft);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(validated.payload, item?.id ?? null);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Could not save this item.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!item || !onDelete || busy) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(item);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Could not delete this item.",
      );
    } finally {
      setDeleting(false);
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
          accessibilityLabel="Close inventory item form"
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
              {item ? "Edit inventory item" : "Add inventory item"}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close inventory item form"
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
              label="Item name"
              value={draft.name}
              onChangeText={(value) => update("name", value)}
              placeholder="e.g. Dish soap"
              required
              editable={!busy}
            />

            <OptionChipGroup
              label="Category"
              options={getSupplyCategoryOptions(draft.category)}
              value={draft.category}
              onChange={(value) => update("category", value)}
              disabled={busy}
            />

            <View className="flex-row gap-3">
              <View className="flex-1">
                <QuickTextField
                  label="Quantity"
                  value={draft.quantity}
                  onChangeText={(value) => update("quantity", value)}
                  placeholder="1"
                  keyboardType="decimal-pad"
                  required
                  editable={!busy}
                />
              </View>
              <View className="flex-1">
                <QuickTextField
                  label="Unit (optional)"
                  value={draft.unit}
                  onChangeText={(value) => update("unit", value)}
                  placeholder="e.g. bottle"
                  editable={!busy}
                />
              </View>
            </View>

            <QuickToggleRow
              label="Low-stock alert"
              description="Show a Low badge when the quantity is at or below the restock threshold."
              value={draft.lowStock}
              onChange={(value) => update("lowStock", value)}
              disabled={busy}
            />

            {draft.lowStock ? (
              <QuickTextField
                label="Restock threshold"
                value={draft.restockThreshold}
                onChangeText={(value) => update("restockThreshold", value)}
                placeholder="1"
                keyboardType="decimal-pad"
                editable={!busy}
              />
            ) : null}

            <QuickTextField
              label="Last-bought price (optional)"
              value={draft.lastPrice}
              onChangeText={(value) => update("lastPrice", value)}
              placeholder="e.g. 4.99"
              keyboardType="decimal-pad"
              editable={!busy}
            />

            <CalendarDateField
              label="Last bought date (optional)"
              value={draft.lastBoughtDate}
              onChange={(iso) => update("lastBoughtDate", iso)}
              placeholder="Pick the last bought date"
              disabled={busy}
              helperText="Shown as the last restocked date on the inventory row."
            />

            <QuickToggleRow
              label="Track fill level"
              description="Only for liquids like dish soap, detergent, or cooking oil — shows a fill bar and a low-level cue at 25% or less."
              value={draft.trackFillLevel}
              onChange={(value) => update("trackFillLevel", value)}
              disabled={busy}
            />

            {draft.trackFillLevel ? (
              <View className="mb-2">
                <View className="flex-row flex-wrap gap-2">
                  {FILL_LEVEL_PRESETS.map((preset) => {
                    const selected = draft.fillLevelPct.trim() === String(preset.value);
                    return (
                      <Pressable
                        key={preset.value}
                        onPress={() => update("fillLevelPct", String(preset.value))}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled: busy }}
                        accessibilityLabel={`Fill level ${preset.label}`}
                        className={cn(
                          "rounded-full border px-3 py-1.5 active:opacity-80",
                          selected
                            ? "border-primary bg-primary-soft"
                            : "border-border bg-surface",
                          busy && "opacity-60",
                        )}
                      >
                        <Text
                          className={cn(
                            "font-inter-semibold text-sm",
                            selected ? "text-primary" : "text-text-secondary",
                          )}
                        >
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <QuickTextField
                  label="Fill level (%)"
                  value={draft.fillLevelPct}
                  onChangeText={(value) => update("fillLevelPct", value)}
                  placeholder="e.g. 50 (leave blank if unsure)"
                  keyboardType="number-pad"
                  editable={!busy}
                />

                {fillPreviewStatus !== "disabled" ? (
                  <View className="mb-2">
                    <View className="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary">
                      <View
                        className="h-1.5 rounded-full"
                        style={{
                          width: `${Math.round(fillPreviewFraction * 100)}%`,
                          backgroundColor: fillPreviewColor,
                        }}
                      />
                    </View>
                    <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
                      {fillPreviewLabel} — low-fill cue at 25% or less.
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <QuickSaveButton
              label={item ? "Save changes" : "Add item"}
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
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel="Keep item"
                    className="rounded-lg border border-border bg-surface px-3 py-1.5 active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-xs text-text-primary">Keep</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDelete()}
                    disabled={busy}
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
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Delete item"
                  className={cn(
                    "mt-3 flex-row items-center justify-center rounded-xl border border-error bg-surface px-4 py-3 active:opacity-80",
                    busy && "opacity-60",
                  )}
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

