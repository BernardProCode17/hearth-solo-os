import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/context/AuthContext";
import {
  fetchHomeProfile,
  getOnboardingErrorMessage,
  updateHasPets as updateHasPetsRequest,
  updateHomeProfile as updateHomeProfileRequest,
} from "@/lib/onboarding";
import type { HomePreferencesPatch } from "@/lib/settingsRules";
import type { HomeProfileRow } from "@/types/contracts";

export type OnboardingStatus = "loading" | "signed-out" | "incomplete" | "complete" | "error";

export interface OnboardingContextValue {
  /** Gate state for routing: signed-out → /sign-in, incomplete → /onboarding, complete → /today. */
  status: OnboardingStatus;
  profile: HomeProfileRow | null;
  errorMessage: string | null;
  /** Re-run the `home_profile` lookup (retry after an error); true on success. */
  refresh: () => Promise<boolean>;
  /** Optimistically mark onboarding complete after `completeOnboarding` succeeds. */
  markCompleted: () => void;
  /** Persist `home_profile.has_pets` and update the shared profile state. */
  updateHasPets: (enabled: boolean) => Promise<HomeProfileRow>;
  /** Persist validated Home Setup / Preferences fields and update the shared profile state. */
  updateHomeProfile: (patch: HomePreferencesPatch) => Promise<HomeProfileRow>;
}

const OnboardingContext = createContext<OnboardingContextValue | undefined>(undefined);

/**
 * Single source of truth for the onboarding gate. A signed-in user is
 * "incomplete" when there is no `home_profile` row yet OR when
 * `onboarding_completed` is false. Query failures become a visible "error"
 * status instead of silently falling back to Today.
 */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const userId = user?.id ?? null;
  const [status, setStatus] = useState<OnboardingStatus>("loading");
  const [profile, setProfile] = useState<HomeProfileRow | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    if (initializing) {
      setStatus("loading");
      setErrorMessage(null);
      return () => {
        active = false;
      };
    }

    if (!userId) {
      setStatus("signed-out");
      setProfile(null);
      setErrorMessage(null);
      return () => {
        active = false;
      };
    }

    setStatus("loading");
    setErrorMessage(null);

    fetchHomeProfile(userId)
      .then((nextProfile) => {
        if (!active) return;
        setProfile(nextProfile);
        setStatus(nextProfile && nextProfile.onboarding_completed ? "complete" : "incomplete");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStatus("error");
        setErrorMessage(getOnboardingErrorMessage(error));
      });

    return () => {
      active = false;
    };
  }, [initializing, userId]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (!userId) return false;
    setErrorMessage(null);
    try {
      const nextProfile = await fetchHomeProfile(userId);
      setProfile(nextProfile);
      setStatus(nextProfile && nextProfile.onboarding_completed ? "complete" : "incomplete");
      return true;
    } catch (error: unknown) {
      setStatus("error");
      setErrorMessage(getOnboardingErrorMessage(error));
      return false;
    }
  }, [userId]);

  const markCompleted = useCallback(() => {
    setProfile((current) => (current ? { ...current, onboarding_completed: true } : current));
    setErrorMessage(null);
    setStatus((current) => (current === "signed-out" ? "signed-out" : "complete"));
  }, []);

  const updateHasPets = useCallback(
    async (enabled: boolean): Promise<HomeProfileRow> => {
      if (!user) throw new Error("Sign in to change your pet care setting.");
      const updated = await updateHasPetsRequest(user.id, enabled);
      setProfile(updated);
      return updated;
    },
    [user],
  );

  const updateHomeProfile = useCallback(
    async (patch: HomePreferencesPatch): Promise<HomeProfileRow> => {
      if (!user) throw new Error("Sign in to change your home settings.");
      const updated = await updateHomeProfileRequest(user.id, patch);
      setProfile(updated);
      return updated;
    },
    [user],
  );

  const value = useMemo<OnboardingContextValue>(
    () => ({
      status,
      profile,
      errorMessage,
      refresh,
      markCompleted,
      updateHasPets,
      updateHomeProfile,
    }),
    [status, profile, errorMessage, refresh, markCompleted, updateHasPets, updateHomeProfile],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingContextValue {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboarding must be used within an OnboardingProvider");
  }
  return context;
}
