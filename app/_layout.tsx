import "../global.css";

import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { Stack } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";

import { HearthSplash } from "@/components/brand/HearthSplash";
import { AuthProvider } from "@/context/AuthContext";
import { BudgetProvider } from "@/context/BudgetContext";
import { CalendarDataProvider } from "@/context/CalendarDataContext";
import { ConsumablesProvider } from "@/context/ConsumablesContext";
import { ContactsProvider } from "@/context/ContactsContext";
import { DigestProvider } from "@/context/DigestContext";
import { DocumentsProvider } from "@/context/DocumentsContext";
import { IdCardsProvider } from "@/context/IdCardsContext";
import { NotesProvider } from "@/context/NotesContext";
import { OnboardingProvider } from "@/context/OnboardingContext";
import { PurchasesProvider } from "@/context/PurchasesContext";
import { RemindersProvider } from "@/context/RemindersContext";
import { RenterCareProvider } from "@/context/RenterCareContext";
import { SafetyProvider } from "@/context/SafetyContext";
import { TasksProvider } from "@/context/TasksContext";
import { VehiclesProvider } from "@/context/VehiclesContext";
import { WorkProvider } from "@/context/WorkContext";
import { hearthTokens } from "@/theme/tokens";

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [splashFinished, setSplashFinished] = useState(false);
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
    // Branded splash paints immediately while Inter loads (no blank frame).
    return (
      <View className="flex-1 bg-canvas">
        <HearthSplash ready={false} />
      </View>
    );
  }

  return (
    <AuthProvider>
      <OnboardingProvider>
        <TasksProvider>
          <BudgetProvider>
            <CalendarDataProvider>
              <NotesProvider>
                <ConsumablesProvider>
                  <DocumentsProvider>
                    <SafetyProvider>
                      <IdCardsProvider>
                      <ContactsProvider>
                      <VehiclesProvider>
                      <RenterCareProvider>
                      <WorkProvider>
                        <RemindersProvider>
                        <PurchasesProvider>
                        <DigestProvider>
                          <StatusBar style="dark" />
                          <View className="flex-1">
                            <Stack
                              screenOptions={{
                                headerShown: false,
                                contentStyle: {
                                  backgroundColor: hearthTokens.colors.surfaceSecondary,
                                },
                              }}
                            >
                              <Stack.Screen name="(tabs)" />
                              <Stack.Screen
                                name="quick-create"
                                options={{ presentation: "modal", animation: "slide_from_bottom" }}
                              />
                            </Stack>
                            {!splashFinished ? (
                              <HearthSplash ready onFinished={() => setSplashFinished(true)} />
                            ) : null}
                          </View>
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
      </OnboardingProvider>
    </AuthProvider>
  );
}


