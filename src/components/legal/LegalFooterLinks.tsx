import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";

import { cn } from "@/lib/cn";

export type LegalFooterLinksProps = {
  /** Extra wrapper classes (e.g. tighter spacing inside the onboarding footer). */
  className?: string;
};

/**
 * Subtle legal footer (v1.13.0, Batch B): "By continuing you agree to our
 * Terms of Service and Privacy Policy." Used on the Sign in / Create account
 * screen and the Onboarding footer. Both links open the in-app readable
 * /legal screen; the live keepwellos.com pages are reachable from there.
 */
export function LegalFooterLinks({ className }: LegalFooterLinksProps) {
  return (
    <View className={cn("items-center", className ?? "mt-6")}>
      <View className="flex-row flex-wrap items-center justify-center">
        <Text className="font-inter-regular text-[11px] text-text-secondary">
          By continuing you agree to our
        </Text>
        <Pressable
          onPress={() => router.push({ pathname: "/legal", params: { doc: "terms" } })}
          accessibilityRole="link"
          accessibilityLabel="Open Terms of Service"
          hitSlop={6}
          className="mx-1 py-0.5 active:opacity-70"
        >
          <Text className="font-inter-semibold text-[11px] text-primary underline">
            Terms of Service
          </Text>
        </Pressable>
        <Text className="font-inter-regular text-[11px] text-text-secondary">and</Text>
        <Pressable
          onPress={() => router.push({ pathname: "/legal", params: { doc: "privacy" } })}
          accessibilityRole="link"
          accessibilityLabel="Open Privacy Policy"
          hitSlop={6}
          className="ml-1 py-0.5 active:opacity-70"
        >
          <Text className="font-inter-semibold text-[11px] text-primary underline">
            Privacy Policy
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
