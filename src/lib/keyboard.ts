import { Platform, type ScrollViewProps } from "react-native";

/**
 * Keyboard handling constants (v1.6.1, QA batch 1).
 *
 * - Modals/sheets: on Android a `<Modal>` is its own window, so the activity's
 *   `adjustResize` does not shrink it — `KeyboardAvoidingView` uses `"height"`
 *   so the sheet shrinks above the keyboard. On iOS the inner `ScrollView`'s
 *   `automaticallyAdjustKeyboardInsets` adds the keyboard inset AND scrolls the
 *   focused input into view, so the KAV must not also add padding.
 * - Full-screen routes: Android relies on Expo's default
 *   `softwareKeyboardLayoutMode: "resize"` (native ScrollView scrolls the
 *   focused input into view); iOS uses `automaticallyAdjustKeyboardInsets`.
 */
export const MODAL_KAV_BEHAVIOR: "height" | undefined =
  Platform.OS === "android" ? "height" : undefined;

/** iOS "interactive" (keyboard follows the drag); Android "on-drag". */
export const KEYBOARD_DISMISS_MODE: ScrollViewProps["keyboardDismissMode"] =
  Platform.OS === "ios" ? "interactive" : "on-drag";
