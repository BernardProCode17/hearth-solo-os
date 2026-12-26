import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { DeleteAccountModal } from "@/components/settings/DeleteAccountModal";
import { useAuth } from "@/context/AuthContext";

/**
 * Account deletion trigger (v1.13.0, Batch B): rendered inside the Settings
 * "Account" accordion under Sign Out. A calm destructive button (hairline error
 * border + error label, never a loud filled bar) that opens the two-step
 * DeleteAccountModal. Hidden copy while signed out.
 */
export function SettingsAccountDeleteCard() {
  const { user } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <View className="pt-3">
      {!user ? (
        <Text className="font-inter-regular text-xs text-text-secondary">
          Sign in to delete your account.
        </Text>
      ) : (
        <>
          <Pressable
            onPress={() => setModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Delete account"
            accessibilityHint="Opens a two-step confirmation before your account is permanently deleted"
            className="items-center justify-center rounded-xl border border-error bg-surface px-4 py-2.5 active:opacity-80"
          >
            <Text className="font-inter-semibold text-sm text-error">Delete account</Text>
          </Pressable>
          <Text className="mt-1.5 text-center font-inter-regular text-[11px] text-text-secondary">
            Permanently removes your account and everything saved in Keepwell OS.
          </Text>
        </>
      )}
      <DeleteAccountModal visible={modalVisible} onClose={() => setModalVisible(false)} />
    </View>
  );
}
