import "../global.css";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";

import { AuthProvider } from "@/context/AuthContext";
import { BudgetProvider } from "@/context/BudgetContext";
import { CalendarDataProvider } from "@/context/CalendarDataContext";
import { ConsumablesProvider } from "@/context/ConsumablesContext";
import { DigestProvider } from "@/context/DigestContext";
import { DocumentsProvider } from "@/context/DocumentsContext";
import { NotesProvider } from "@/context/NotesContext";
import { OnboardingProvider } from "@/context/OnboardingContext";
import { SafetyProvider } from "@/context/SafetyContext";
import { TasksProvider } from "@/context/TasksContext";
import { hearthTokens } from "@/theme/tokens";

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded && !fontsError) {
    // Keep the native splash up until Inter is ready.
    return null;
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
                      <DigestProvider>
                        <StatusBar style="dark" />
                        <Stack
                          screenOptions={{
                            headerShown: false,
                            contentStyle: { backgroundColor: hearthTokens.colors.surfaceSecondary },
                          }}
                        >
                          <Stack.Screen name="(tabs)" />
                          <Stack.Screen
                            name="quick-create"
                            options={{ presentation: "modal", animation: "slide_from_bottom" }}
                          />
                        </Stack>
                      </DigestProvider>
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


