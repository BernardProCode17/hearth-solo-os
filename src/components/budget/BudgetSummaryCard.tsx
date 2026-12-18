import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCAD } from "@/lib/formatCAD";
import { hearthTokens } from "@/theme/tokens";

export type BudgetSummaryCardProps = {
  monthLabel: string;
  income: number;
  spent: number;
  remaining: number;
  canEditIncome: boolean;
  onSaveIncome: (amount: number) => Promise<void>;
};

/** Monthly CAD summary: Income / Spent / Remaining with inline income editing. */
export function BudgetSummaryCard({
  monthLabel,
  income,
  spent,
  remaining,
  canEditIncome,
  onSaveIncome,
}: BudgetSummaryCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const startEditing = () => {
    setDraft(income.toFixed(2));
    setLocalError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setLocalError(null);
  };

  const handleSave = async () => {
    if (saving) return;
    const parsed = Number(draft.trim().replace(/[$,\s]/g, ""));
    if (draft.trim().length === 0 || !Number.isFinite(parsed) || parsed < 0) {
      setLocalError("Enter an income of 0 or more.");
      return;
    }

    setSaving(true);
    setLocalError(null);
    try {
      await onSaveIncome(parsed);
      setEditing(false);
    } catch {
      // BudgetContext surfaces the action error banner.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-semibold text-base text-text-primary">{monthLabel}</Text>
        {canEditIncome && !editing ? (
          <Pressable
            onPress={startEditing}
            accessibilityRole="button"
            accessibilityLabel="Edit monthly income"
            hitSlop={8}
            className="flex-row items-center active:opacity-70"
          >
            <Ionicons name="pencil" size={13} color={hearthTokens.colors.primary} />
            <Text className="ml-1 font-inter-semibold text-xs text-primary">Edit income</Text>
          </Pressable>
        ) : null}
      </View>

      <View className="mt-4 flex-row">
        <SummaryStat label="Income" value={formatCAD(income)} />
        <SummaryStat label="Spent" value={formatCAD(spent)} />
        <SummaryStat
          label="Remaining"
          value={formatCAD(remaining)}
          valueClassName={remaining < 0 ? "text-error" : "text-success"}
        />
      </View>

      {editing ? (
        <View className="mt-4 border-t border-border pt-3">
          <Text className="font-inter-medium text-sm text-text-secondary">
            Monthly income (CAD)
          </Text>
          <View className="mt-2 flex-row items-center gap-2">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={hearthTokens.colors.textSecondary}
              accessibilityLabel="Monthly income"
              className="flex-1 rounded-xl border border-border bg-surface-secondary px-3 py-2.5 font-inter-regular text-base text-text-primary"
            />
            <Pressable
              onPress={handleSave}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Save income"
              className={cn(
                "items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                saving && "opacity-70",
              )}
            >
              {saving ? (
                <ActivityIndicator color={hearthTokens.colors.surface} />
              ) : (
                <Text className="font-inter-semibold text-sm text-white">Save</Text>
              )}
            </Pressable>
            <Pressable
              onPress={cancelEditing}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Cancel income edit"
              className="items-center justify-center rounded-xl border border-border-strong bg-surface px-3 py-2.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-primary">Cancel</Text>
            </Pressable>
          </View>
          {localError ? (
            <Text className="mt-2 font-inter-medium text-xs text-error">{localError}</Text>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

type SummaryStatProps = {
  label: string;
  value: string;
  valueClassName?: string;
};

function SummaryStat({ label, value, valueClassName }: SummaryStatProps) {
  return (
    <View className="flex-1">
      <Text className="font-inter-medium text-xs text-text-secondary">{label}</Text>
      <Text
        numberOfLines={1}
        className={cn("mt-1 font-inter-bold text-base text-text-primary", valueClassName)}
      >
        {value}
      </Text>
    </View>
  );
}
