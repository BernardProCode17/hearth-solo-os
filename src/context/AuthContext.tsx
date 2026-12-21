import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthError, Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";

import { parseRecoveryUrl } from "@/lib/passwordRecoveryRules";
import { supabase } from "@/lib/supabase";

export interface AuthContextValue {
  /** Current Supabase session, or null when signed out. */
  session: Session | null;
  /** Convenience alias for `session?.user ?? null`. */
  user: User | null;
  /** True until the persisted session has been restored on app start. */
  initializing: boolean;
  /** Resolves to the Supabase AuthError on failure, or null on success. */
  signInWithEmail: (email: string, password: string) => Promise<AuthError | null>;
  signUpWithEmail: (email: string, password: string) => Promise<AuthError | null>;
  signOut: () => Promise<AuthError | null>;
  /** Sends the reset email with a deep-link redirect to /reset-password. */
  resetPassword: (email: string) => Promise<AuthError | null>;
  /** Sets a new password on the active (recovery) session. */
  updatePassword: (password: string) => Promise<AuthError | null>;
  /** True while a recovery session is active (PASSWORD_RECOVERY event or deep link). */
  passwordRecovery: boolean;
  /** Consume a recovery deep link (`hearth://reset-password#access_token=…` or `?code=…`). */
  completeRecoveryFromUrl: (url: string) => Promise<Error | null>;
  /** Leave recovery mode (after the password was updated or the user backs out). */
  clearPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        setInitializing(false);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setInitializing(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setInitializing(false);
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      if (event === "SIGNED_OUT") setPasswordRecovery(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error;
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return error;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    return error;
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    // Deep link back into the app (hearth://reset-password); Supabase appends the
    // recovery tokens / code. Add this URL to Supabase Auth → Redirect URLs.
    const redirectTo = Linking.createURL("/reset-password");
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    return error;
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return error;
  }, []);

  const completeRecoveryFromUrl = useCallback(async (url: string): Promise<Error | null> => {
    const params = parseRecoveryUrl(url);
    if (params.errorDescription) {
      return new Error(params.errorDescription);
    }
    try {
      if (params.accessToken && params.refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: params.accessToken,
          refresh_token: params.refreshToken,
        });
        if (error) return error;
        setPasswordRecovery(true);
        return null;
      }
      if (params.code) {
        const { error } = await supabase.auth.exchangeCodeForSession(params.code);
        if (error) return error;
        setPasswordRecovery(true);
        return null;
      }
    } catch (error) {
      return error instanceof Error ? error : new Error("Could not open your reset link.");
    }
    return null;
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setPasswordRecovery(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      initializing,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      resetPassword,
      updatePassword,
      passwordRecovery,
      completeRecoveryFromUrl,
      clearPasswordRecovery,
    }),
    [
      session,
      initializing,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      resetPassword,
      updatePassword,
      passwordRecovery,
      completeRecoveryFromUrl,
      clearPasswordRecovery,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
