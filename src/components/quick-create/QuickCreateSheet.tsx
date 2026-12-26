import type { ComponentProps } from "react";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EventQuickForm } from "@/components/quick-create/EventQuickForm";
import { GlobalSearchPanel } from "@/components/quick-create/GlobalSearchPanel";
import { MoneyQuickForm } from "@/components/quick-create/MoneyQuickForm";
import { NoteQuickForm } from "@/components/quick-create/NoteQuickForm";
import { SupplyDocumentQuickForm } from "@/components/quick-create/SupplyDocumentQuickForm";
import { TaskQuickForm } from "@/components/quick-create/TaskQuickForm";
import { StatusDot } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { goBackOr } from "@/lib/navigation";
import {
  getContextPrimaryAction,
  getContextQuickActions,
  getLockedQuickCreateTitle,
  getOrderedQuickActions,
  getQuickContextLabel,
  resolveLockedSupplyDocumentModeParam,
  resolveOptionalQuickActionParam,
  resolveQuickActionParam,
  resolveQuickContextParam,
  resolveSupplyDocumentModeParam,
  type QuickContextAction,
  type QuickCreateActionKey,
} from "@/lib/quickCreateRules";
import { keepwellTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const ACTION_META: Record<
  QuickCreateActionKey,
  { label: string; gridLabel: string; description: string; icon: IoniconName }
> = {
  task: {
    label: "New Task",
    gridLabel: "Task",
    description: "Add a household task",
    icon: "create-outline",
  },
  event: {
    label: "New Event",
    gridLabel: "Event",
    description: "Add a calendar event",
    icon: "calendar-outline",
  },
  expense_bill: {
    label: "New Expense/Bill",
    gridLabel: "Expense / Bill",
    description: "Log spending or a recurring bill",
    icon: "receipt-outline",
  },
  note: {
    label: "New Note",
    gridLabel: "Note",
    description: "Save a reference note",
    icon: "document-text-outline",
  },
  supply_document: {
    label: "Add Supply/Document",
    gridLabel: "Supply / Doc",
    description: "Track a supply or home document",
    icon: "add-circle-outline",
  },
  purchase: {
    label: "Planned purchase",
    gridLabel: "Planned Purchase",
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
    lock?: string;
    ctx?: string;
  }>();

  const suggestedAction = resolveQuickActionParam(firstParam(params.suggest));
  /** v1.6.1: Vault opens the Supply/Document form locked to Document only. */
  const lockedMode = resolveLockedSupplyDocumentModeParam(firstParam(params.lock));
  const supplyMode = lockedMode ?? resolveSupplyDocumentModeParam(firstParam(params.mode));
  const directAction = resolveOptionalQuickActionParam(firstParam(params.action));
  const initialNotebookId = firstParam(params.notebook) ?? null;
  const orderedActions = getOrderedQuickActions(suggestedAction);
  /** v1.7.0: screen context ("For this screen" quick actions + Global Search). */
  const context = resolveQuickContextParam(firstParam(params.ctx));
  const contextActions = getContextQuickActions(context);
  const contextLabel = context ? getQuickContextLabel(context) : null;
  /**
   * v1.7.1: the screen's own primary action (Maintenance request / New lease /
   * Quick note) is highlighted instead of the generic grid "Suggested" match.
   */
  const contextPrimary = getContextPrimaryAction(context);

  const [activeAction, setActiveAction] = useState<QuickCreateActionKey | null>(
    lockedMode ? "supply_document" : directAction,
  );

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

  /**
   * "For this screen" action: opens the inline quick form, or redirects to the
   * owning screen with `?add=<key>&t=<ts>` so that screen's own modal opens.
   */
  const handleContextAction = (contextAction: QuickContextAction) => {
    if (contextAction.action) {
      setActiveAction(contextAction.action);
      return;
    }
    if (!contextAction.pathname || !contextAction.add) return;
    const nextParams: Record<string, string> = {
      add: contextAction.add,
      t: String(Date.now()),
    };
    if (contextAction.tab) nextParams.tab = contextAction.tab;
    router.replace({ pathname: contextAction.pathname, params: nextParams } as never);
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
        return (
          <SupplyDocumentQuickForm
            initialMode={supplyMode}
            lockMode={lockedMode}
            onSaved={closeSheet}
          />
        );
      case "purchase":
        // Handled by openPurchaseShortcut (navigates to Budget → Buying add modal).
        return null;
    }
  };

  const headerTitle = lockedMode
    ? getLockedQuickCreateTitle(lockedMode)
    : activeAction
      ? ACTION_META[activeAction].label
      : "Quick Create";

  return (
    <KeyboardAvoidingView
      className="flex-1 justify-end"
      behavior={MODAL_KAV_BEHAVIOR}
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
          {activeAction && !lockedMode ? (
            <Pressable
              onPress={() => setActiveAction(null)}
              accessibilityRole="button"
              accessibilityLabel="Back to quick create actions"
              hitSlop={8}
              className="mr-2 h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="chevron-back" size={20} color={keepwellTokens.colors.textPrimary} />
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
            <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
          </Pressable>
        </View>

        {activeAction ? (
          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={KEYBOARD_DISMISS_MODE}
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
            <GlobalSearchPanel />

            {contextActions.length > 0 && contextLabel ? (
              <View className="mb-4">
                <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
                  For this screen · {contextLabel}
                </Text>
                <View className="overflow-hidden rounded-2xl border border-primary bg-primary-soft">
                  {contextActions.map((contextAction, index) => {
                    const isPrimary = contextPrimary?.key === contextAction.key;
                    return (
                      <Pressable
                        key={contextAction.key}
                        onPress={() => handleContextAction(contextAction)}
                        accessibilityRole="button"
                        accessibilityLabel={contextAction.label}
                        className={cn(
                          "flex-row items-center px-3 py-2.5 active:opacity-70",
                          index > 0 && "border-t border-border",
                          isPrimary && "bg-surface",
                        )}
                      >
                        <View className="flex-1 pr-2">
                          <Text className="font-inter-semibold text-sm text-text-primary">
                            {contextAction.label}
                          </Text>
                          {isPrimary ? (
                            <View className="mt-0.5 flex-row items-center">
                              <StatusDot tone="sage" size={6} />
                              <Text className="ml-1.5 font-inter-medium text-[11px] text-primary">
                                Suggested · {contextAction.description}
                              </Text>
                            </View>
                          ) : (
                            <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                              {contextAction.description}
                            </Text>
                          )}
                        </View>
                        <Ionicons
                          name="arrow-forward"
                          size={16}
                          color={keepwellTokens.colors.primary}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <Text className="mb-2 font-inter-semibold text-sm text-text-secondary">
              Everything
            </Text>
            <Text className="mb-3 font-inter-regular text-sm text-text-secondary">
              Pick an action — the highlighted one matches your current screen.
            </Text>
            <View className="flex-row flex-wrap justify-between">
              {orderedActions.map((key) => {
                const meta = ACTION_META[key];
                const isSuggested = key === suggestedAction && !contextPrimary;
                return (
                  <Pressable
                    key={key}
                    onPress={() => handleSelectAction(key)}
                    accessibilityRole="button"
                    accessibilityLabel={meta.label}
                    className={cn(
                      "mb-3 w-[48%] rounded-2xl border p-4 active:opacity-80",
                      isSuggested ? "border-primary bg-primary-soft" : "border-border bg-surface",
                    )}
                  >
                    <View
                      className={cn(
                        "mb-3 h-11 w-11 items-center justify-center rounded-xl",
                        isSuggested ? "bg-surface" : "bg-primary-soft",
                      )}
                    >
                      <Ionicons name={meta.icon} size={20} color={keepwellTokens.colors.primary} />
                    </View>
                    <Text
                      className="font-inter-semibold text-sm text-text-primary"
                      numberOfLines={1}
                    >
                      {meta.gridLabel}
                    </Text>
                    {isSuggested ? (
                      <View className="mt-1.5 flex-row items-center">
                        <StatusDot tone="sage" size={6} />
                        <Text className="ml-1.5 font-inter-medium text-[11px] text-primary">
                          Suggested
                        </Text>
                      </View>
                    ) : (
                      <Text
                        className="mt-1.5 font-inter-regular text-[11px] text-text-secondary"
                        numberOfLines={1}
                      >
                        {meta.description}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
