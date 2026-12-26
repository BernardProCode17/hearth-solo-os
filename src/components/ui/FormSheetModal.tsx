import type { ReactNode } from "react";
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

import { KEYBOARD_DISMISS_MODE, MODAL_KAV_BEHAVIOR } from "@/lib/keyboard";
import { keepwellTokens } from "@/theme/tokens";

export type FormSheetModalProps = {
  visible: boolean;
  onClose: () => void;
  /** Sheet title shown top-left. */
  title: string;
  /** a11y label shared by the backdrop and the close button. */
  closeLabel: string;
  /**
   * Optional pinned content right under the title row (e.g. a segmented toggle
   * that switches the form inside the same modal). Not scrolled.
   */
  header?: ReactNode;
  /** Scrollable form content. */
  children: ReactNode;
};

/**
 * Shared bottom-sheet modal shell (v1.8.0): grabber handle, title + close row,
 * optional pinned header accessory, keyboard-safe scroll body. Replaces the
 * copy-pasted Modal/KeyboardAvoidingView/ScrollView boilerplate in the create +
 * edit sheets so keyboard handling stays uniform (`MODAL_KAV_BEHAVIOR`,
 * `automaticallyAdjustKeyboardInsets`, dismiss mode).
 */
export function FormSheetModal({
  visible,
  onClose,
  title,
  closeLabel,
  header,
  children,
}: FormSheetModalProps) {
  const insets = useSafeAreaInsets();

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
          accessibilityLabel={closeLabel}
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
            <Text className="flex-1 font-inter-bold text-xl text-text-primary">{title}</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={8}
              className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
            >
              <Ionicons name="close" size={20} color={keepwellTokens.colors.textPrimary} />
            </Pressable>
          </View>
          {header ? <View className="px-4 pb-2">{header}</View> : null}
          <ScrollView
            className="px-4"
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode={KEYBOARD_DISMISS_MODE}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
