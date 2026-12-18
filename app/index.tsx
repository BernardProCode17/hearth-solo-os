import { useEffect, useState } from "react";
import { View } from "react-native";
import { Redirect } from "expo-router";

import { useAuth } from "@/context/AuthContext";
import { fetchHomeProfile } from "@/lib/onboarding";

type GateState = "checking" | "onboarding" | "today";

/**
 * Entry route: signed-in users who have not finished Home Setup go to
 * Onboarding (#1); everyone else lands on Today (#2). Signed-out sessions keep
 * the Today fallback until the sign-in screen exists.
 */
export default function Index() {
  const { user, initializing } = useAuth();
  const [gate, setGate] = useState<GateState>("checking");

  useEffect(() => {
    let active = true;

    if (initializing) {
      setGate("checking");
      return () => {
        active = false;
      };
    }

    if (!user) {
      setGate("today");
      return () => {
        active = false;
      };
    }

    setGate("checking");
    fetchHomeProfile(user.id)
      .then((profile) => {
        if (!active) return;
        setGate(profile && !profile.onboarding_completed ? "onboarding" : "today");
      })
      .catch(() => {
        if (!active) return;
        setGate("today");
      });

    return () => {
      active = false;
    };
  }, [initializing, user]);

  if (gate === "checking") {
    return <View className="flex-1 bg-surface-secondary" />;
  }

  return <Redirect href={gate === "onboarding" ? "/onboarding" : "/today"} />;
}

