import type { ComponentProps } from "react";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EventQuickForm } from "@/components/quick-create/EventQuickForm";
import { MoneyQuickForm } from "@/components/quick-create/MoneyQuickForm";
import { NoteQuickForm } from "@/components/quick-create/NoteQuickForm";
import { SupplyDocumentQuickForm } from "@/components/quick-create/SupplyDocumentQuickForm";
import { TaskQuickForm } from "@/components/quick-create/TaskQuickForm";
import { Badge, Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { goBackOr } from "@/lib/navigation";
import {
  getOrderedQuickActions,
  resolveOptionalQuickActionParam,
  resolveQuickActionParam,
  resolveSupplyDocumentModeParam,
  type QuickCreateActionKey,
} from "@/lib/quickCreateRules";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const ACTION_META: Record<
  QuickCreateActionKey,
  { label: string; description: string; icon: IoniconName }
> = {
  task: { label: "New Task", description: "Add a household task", icon: "create-outline" },
  event: { label: "New Event", description: "Add a calendar event", icon: "calendar-outline" },
  expense_bill: {
    label: "New Expense/Bill",
    description: "Log spending or a recurring bill",
    icon: "receipt-outline",
  },
  note: { label: "New Note", description: "Save a reference note", icon: "document-text-outline" },
  supply_document: {
    label: "Add Supply/Document",
    description: "Track a supply or home document",
    icon: "add-circle-outline",
  },
  purchase: {
    label: "Planned purchase",
    description: "Add an item to your Buying list",
    icon: "cart-outline",
  },
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Quick Create bottom sheet (#3): context-aware action list with the suggested
 * action pinned first + inline create forms backed by the shared contexts.
 * Page-level add buttons pass `action` so the matching form opens directly;
 * the back chevron still reveals the full action list.
 */
export function QuickCreateSheet() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    suggest?: string;
    mode?: string;
    action?: string;
    notebook?: string;
  }>();

  const suggestedAction = resolveQuickActionParam(firstParam(params.suggest));
  const supplyMode = resolveSupplyDocumentModeParam(firstParam(params.mode));
  const directAction = resolveOptionalQuickActionParam(firstParam(params.action));
  const initialNotebookId = firstParam(params.notebook) ?? null;
  const orderedActions = getOrderedQuickActions(suggestedAction);

  const [activeAction, setActiveAction] = useState<QuickCreateActionKey | null>(directAction);

  const closeSheet = () => {
    goBackOr("/today");
  };

  /** Planned purchase shortcut: closes the sheet and opens the Purchases add modal. */
  const openPurchaseShortcut = () => {
    router.replace({
      pathname: "/budget",
      params: { section: "purchases", add: String(Date.now()) },
    });
  };

  const handleSelectAction = (key: QuickCreateActionKey) => {
    if (key === "purchase") {
      openPurchaseShortcut();
      return;
    }
    setActiveAction(key);
  };

  const renderForm = () => {
    if (!activeAction) return null;
    switch (activeAction) {
      case "task":
        return <TaskQuickForm onSaved={closeSheet} />;
      case "event":
        return <EventQuickForm onSaved={closeSheet} />;
      case "expense_bill":
        return <MoneyQuickForm onSaved={closeSheet} />;
      case "note":
        return <NoteQuickForm onSaved={closeSheet} initialNotebookId={initialNotebookId} />;
      case "supply_document":
        return <SupplyDocumentQuickForm initialMode={supplyMode} onSaved={closeSheet} />;
      case "purchase":
        // Handled by openPurchaseShortcut (navigates to Budget → Buying add modal).
        return null;
    }
  };

  const headerTitle = activeAction ? ACTION_META[activeAction].label : "Quick Create";

  return (
    <KeyboardAvoidingView
      className="flex-1 justify-end"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
    >
      <Pressable
        onPress={closeSheet}
        accessibilityRole="button"
        accessibilityLabel="Close quick create"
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
          {activeAction ? (
            <Pressable
              onPress={() => setActiveAction(null)}
              accessibilityRole="button"
              accessibilityLabel="Back to quick create actions"
              hitSlop={8}
              className="mr-2 h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="chevron-back" size={20} color={hearthTokens.colors.textPrimary} />
            </Pressable>
          ) : null}
          <Text className="flex-1 font-inter-bold text-xl text-text-primary">{headerTitle}</Text>
          <Pressable
            onPress={closeSheet}
            accessibilityRole="button"
            accessibilityLabel="Close quick create"
            hitSlop={8}
            className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
          >
            <Ionicons name="close" size={20} color={hearthTokens.colors.textPrimary} />
          </Pressable>
        </View>

        {activeAction ? (
          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {renderForm()}
          </ScrollView>
        ) : (
          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
          >
            <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
              Pick an action — the suggested one matches your current screen.
            </Text>
            <Card className="p-0">
              {orderedActions.map((key, index) => {
                const meta = ACTION_META[key];
                const isSuggested = key === suggestedAction;
                return (
                  <Pressable
                    key={key}
                    onPress={() => handleSelectAction(key)}
                    accessibilityRole="button"
                    accessibilityLabel={meta.label}
                    className={cn(
                      "flex-row items-center px-4 py-3.5 active:bg-surface-secondary",
                      index > 0 && "border-t border-border",
                      isSuggested && "bg-primary-soft",
                    )}
                  >
                    <View
                      className={cn(
                        "mr-3 h-9 w-9 items-center justify-center rounded-xl",
                        isSuggested ? "bg-surface" : "bg-primary-soft",
                      )}
                    >
                      <Ionicons name={meta.icon} size={18} color={hearthTokens.colors.primary} />
                    </View>
                    <View className="flex-1">
                      <Text className="font-inter-semibold text-base text-text-primary">
                        {meta.label}
                      </Text>
                      <Text className="font-inter-regular text-xs text-text-secondary">
                        {meta.description}
                      </Text>
                    </View>
                    {isSuggested ? (
                      <Badge label="Suggested" tone="primary" className="mr-2" />
                    ) : null}
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={hearthTokens.colors.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </Card>
          </ScrollView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
