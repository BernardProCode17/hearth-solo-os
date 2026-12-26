import "../global.css";

import { useEffect, useMemo, useState } from "react";
import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import { vars } from "nativewind";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";

import { KeepwellSplash } from "@/components/brand/KeepwellSplash";
import { LanguageProfileSync } from "@/components/settings/LanguageProfileSync";
import { ThemeProfileSync } from "@/components/settings/ThemeProfileSync";
import { AnalyticsProvider, AnalyticsScreenTracker } from "@/context/AnalyticsContext";
import { AuthProvider } from "@/context/AuthContext";
import { BudgetProvider } from "@/context/BudgetContext";
import { CalendarDataProvider } from "@/context/CalendarDataContext";
import { ConsumablesProvider } from "@/context/ConsumablesContext";
import { ContactsProvider } from "@/context/ContactsContext";
import { DigestProvider } from "@/context/DigestContext";
import { DocumentsProvider } from "@/context/DocumentsContext";
import { IdCardsProvider } from "@/context/IdCardsContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { NotesProvider } from "@/context/NotesContext";
import { OnboardingProvider } from "@/context/OnboardingContext";
import { PurchasesProvider } from "@/context/PurchasesContext";
import { RemindersProvider } from "@/context/RemindersContext";
import { RenterCareProvider } from "@/context/RenterCareContext";
import { SafetyProvider } from "@/context/SafetyContext";
import { TabBarProvider } from "@/context/TabBarContext";
import { TasksProvider } from "@/context/TasksContext";
import { ThemeProvider, useTheme, useThemeColors } from "@/context/ThemeContext";
import { VaultLockProvider } from "@/context/VaultLockContext";
import { VehiclesProvider } from "@/context/VehiclesContext";
import { WorkProvider } from "@/context/WorkContext";
import { getThemeVars } from "@/theme/themes";
import { keepwellTokens } from "@/theme/tokens";

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const fontsReady = fontsLoaded || Boolean(fontsError);

  // v1.9.0 (Batch 3): tablets are supported (`supportsTablet: true` + portrait
  // manifest orientation) — the runtime lock keeps every screen portrait only.
  // Best effort: iPadOS requires UIRequiresFullScreen for a hard lock, so a
  // rejected lock is ignored and the manifest orientation still applies.
  useEffect(() => {
    if (Platform.OS === "web") return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT).catch(
      () => undefined,
    );
  }, []);

  if (!fontsReady) {
    // Branded splash paints immediately while Inter loads (static Linen canvas —
    // the theme provider mounts once the fonts are ready).
    return (
      <View style={{ flex: 1, backgroundColor: keepwellTokens.colors.canvas }}>
        <KeepwellSplash ready={false} />
      </View>
    );
  }

  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          {/* v1.14.0: privacy-first, PII-free product analytics (PostHog).
              Opt-out via Settings -> App settings; renders children directly
              when no PostHog key is configured in this build. */}
          <AnalyticsProvider>
            <OnboardingProvider>
              <ThemeProfileSync />
              <VaultLockProvider>
              <TasksProvider>
                <BudgetProvider>
                  <CalendarDataProvider>
                    <NotesProvider>
                      <ConsumablesProvider>
                        <DocumentsProvider>
                          <SafetyProvider>
                            {/* v1.11.1 hotfix: needs SafetyProvider (profiles.language_code)
                                as well as AuthProvider + LanguageProvider, so it must render
                                inside SafetyProvider — never above it. */}
                            <LanguageProfileSync />
                            <IdCardsProvider>
                              <ContactsProvider>
                                <VehiclesProvider>
                                  <RenterCareProvider>
                                    <WorkProvider>
                                      <RemindersProvider>
                                        <PurchasesProvider>
                                          <DigestProvider>
                                            {/* v1.12.0: bottom menu bar slots (device preference) */}
                                            <TabBarProvider>
                                              <ThemedShell />
                                            </TabBarProvider>
                                          </DigestProvider>
                                        </PurchasesProvider>
                                      </RemindersProvider>
                                    </WorkProvider>
                                  </RenterCareProvider>
                                </VehiclesProvider>
                              </ContactsProvider>
                            </IdCardsProvider>
                          </SafetyProvider>
                        </DocumentsProvider>
                      </ConsumablesProvider>
                    </NotesProvider>
                  </CalendarDataProvider>
                </BudgetProvider>
              </TasksProvider>
            </VaultLockProvider>
            </OnboardingProvider>
          </AnalyticsProvider>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

/**
 * Themed app shell (v1.10.0): applies the active light-theme palette as
 * NativeWind CSS variables on the wrapper View so every `bg-*` / `text-*` /
 * `border-*` class re-resolves live, and themes the Stack background.
 */
function ThemedShell() {
  const { themeId } = useTheme();
  const colors = useThemeColors();
  const [splashFinished, setSplashFinished] = useState(false);
  const themeVars = useMemo(() => getThemeVars(themeId), [themeId]);

  return (
    <>
      <StatusBar style="dark" />
      {/* v1.14.0: one PII-free screen_viewed event per route (pathname only). */}
      <AnalyticsScreenTracker />
      <View className="flex-1" style={vars(themeVars)}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.surfaceSecondary },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="quick-create"
            options={{ presentation: "modal", animation: "slide_from_bottom" }}
          />
        </Stack>
        {!splashFinished ? (
          <KeepwellSplash ready onFinished={() => setSplashFinished(true)} />
        ) : null}
      </View>
    </>
  );
}


