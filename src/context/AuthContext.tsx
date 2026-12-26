import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AuthError, Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import {
  clearKeepwellLocalKeys,
  requestAccountDeletion,
  type AccountDeletionResult,
} from "@/lib/accountDeletion";
import { trackAccountDeleted, trackSignInCompleted } from "@/lib/analytics";
import { parseRecoveryUrl } from "@/lib/passwordRecoveryRules";
import { supabase } from "@/lib/supabase";

/** Result of email sign-up: a session exists instantly unless email confirmation is ON. */
export interface SignUpResult {
  error: AuthError | null;
  /** True when Supabase requires the user to confirm their email before a session exists. */
  needsEmailConfirmation: boolean;
}

/**
 * Redirect URL for Supabase Auth links (OAuth callback, email confirmation,
 * password recovery). Web uses the current origin; native uses the app scheme
 * deep link (`keepwell://auth-callback` / `keepwell://reset-password` in standalone
 * builds, `exp://…/--/auth-callback` in Expo Go). Every value must be listed in
 * Supabase Auth → URL Configuration → Redirect URLs.
 */
export function getAuthRedirectUrl(path: string): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const origin = window.location?.origin;
    if (origin && origin !== "null") return `${origin}${path}`;
  }
  return Linking.createURL(path);
}

/** AsyncStorage key for the "check your inbox" pending-confirmation email. */
const PENDING_CONFIRM_STORAGE_KEY = "keepwell:auth:pending-confirm:v1";
/** Pre-rename (Hearth) key - read once as a fallback, then migrated. */
const LEGACY_PENDING_CONFIRM_STORAGE_KEY = "hearth:auth:pending-confirm:v1";

export interface AuthContextValue {
  /** Current Supabase session, or null when signed out. */
  session: Session | null;
  /** Convenience alias for `session?.user ?? null`. */
  user: User | null;
  /** True until the persisted session has been restored on app start. */
  initializing: boolean;
  /** Resolves to the Supabase AuthError on failure, or null on success. */
  signInWithEmail: (email: string, password: string) => Promise<AuthError | null>;
  /**
   * Creates an email/password account. `needsEmailConfirmation` is true when
   * Supabase did not return a session (Auth → Email → "Confirm email" ON).
   */
  signUpWithEmail: (email: string, password: string) => Promise<SignUpResult>;
  /** Resend the sign-up confirmation email (redirects to /auth-callback). */
  resendConfirmationEmail: (email: string) => Promise<AuthError | null>;
  /**
   * Starts Google OAuth via Supabase. Web redirects the browser to Google;
   * native opens an in-app browser session and exchanges the callback code.
   * Resolves to an Error (friendly message via `getFriendlyAuthError`) or null
   * (success, or the user dismissed the browser sheet).
   */
  signInWithGoogle: () => Promise<Error | null>;
  /**
   * Finishes an auth callback URL (OAuth / email-confirmation redirect) —
   * handles `?code=…` (PKCE) and `#access_token=…&refresh_token=…` (implicit).
   */
  completeAuthCallbackFromUrl: (url: string) => Promise<Error | null>;
  /** Email waiting on confirmation (persisted locally; cleared once a session exists). */
  pendingConfirmationEmail: string | null;
  /** Remember the email that needs confirmation so previews/banners can reference it. */
  setPendingConfirmationEmail: (email: string) => Promise<void>;
  /** Forget the pending-confirmation email (e.g. "Use another email"). */
  clearPendingConfirmationEmail: () => Promise<void>;
  signOut: () => Promise<AuthError | null>;
  /**
   * Permanently deletes the signed-in account via the `delete-account` Edge
   * Function (v1.13.0). On success: clears every `keepwell:*` + legacy
   * `hearth:*` AsyncStorage key, signs the device out locally and resolves
   * `{ ok: true }`. On failure nothing local is touched and the result carries
   * an honest message saying nothing was deleted.
   */
  deleteAccount: () => Promise<AccountDeletionResult>;
  /** Sends the reset email with a deep-link redirect to /reset-password. */
  resetPassword: (email: string) => Promise<AuthError | null>;
  /** Sets a new password on the active (recovery) session. */
  updatePassword: (password: string) => Promise<AuthError | null>;
  /** True while a recovery session is active (PASSWORD_RECOVERY event or deep link). */
  passwordRecovery: boolean;
  /** Consume a recovery deep link (`keepwell://reset-password#access_token=…` or `?code=…`). */
  completeRecoveryFromUrl: (url: string) => Promise<Error | null>;
  /** Leave recovery mode (after the password was updated or the user backs out). */
  clearPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmailState] = useState<string | null>(
    null,
  );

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

  // Restore the pending-confirmation email on app start (so the banner and
  // preview mode survive a reload while the user is still unconfirmed).
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(PENDING_CONFIRM_STORAGE_KEY)
      .then(async (stored) => {
        if (!active) return;
        let value = stored;
        if (!value || value.trim().length === 0) {
          // v1.12.0 rename: read the legacy Hearth key once and migrate it.
          const legacy = await AsyncStorage.getItem(LEGACY_PENDING_CONFIRM_STORAGE_KEY);
          if (legacy && legacy.trim().length > 0) {
            value = legacy;
            void AsyncStorage.setItem(PENDING_CONFIRM_STORAGE_KEY, legacy).catch(() => undefined);
            void AsyncStorage.removeItem(LEGACY_PENDING_CONFIRM_STORAGE_KEY).catch(() => undefined);
          }
        }
        if (!active) return;
        if (value && value.trim().length > 0) setPendingConfirmationEmailState(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Any real session (confirmed email, Google, password sign-in, recovery)
  // means the pending-confirmation reminder is no longer needed.
  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (!userId) return;
    setPendingConfirmationEmailState(null);
    void AsyncStorage.removeItem(PENDING_CONFIRM_STORAGE_KEY).catch(() => undefined);
    void AsyncStorage.removeItem(LEGACY_PENDING_CONFIRM_STORAGE_KEY).catch(() => undefined);
  }, [userId]);

  const setPendingConfirmationEmail = useCallback(async (email: string) => {
    const normalized = email.trim().toLowerCase();
    if (normalized.length === 0) return;
    setPendingConfirmationEmailState(normalized);
    try {
      await AsyncStorage.setItem(PENDING_CONFIRM_STORAGE_KEY, normalized);
    } catch {
      // Best-effort persistence only; the in-memory value still drives the UI.
    }
  }, []);

  const clearPendingConfirmationEmail = useCallback(async () => {
    setPendingConfirmationEmailState(null);
    try {
      await AsyncStorage.removeItem(PENDING_CONFIRM_STORAGE_KEY);
      await AsyncStorage.removeItem(LEGACY_PENDING_CONFIRM_STORAGE_KEY);
    } catch {
      // Best-effort persistence only.
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error;
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string): Promise<SignUpResult> => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: getAuthRedirectUrl("/auth-callback") },
      });
      return {
        error,
        needsEmailConfirmation: error === null && data.session === null,
      };
    },
    [],
  );

  const resendConfirmationEmail = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: getAuthRedirectUrl("/auth-callback") },
    });
    return error;
  }, []);

  const completeAuthCallbackFromUrl = useCallback(async (url: string): Promise<Error | null> => {
    const params = parseRecoveryUrl(url);
    if (params.errorDescription) {
      return new Error(params.errorDescription);
    }
    try {
      if (params.code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(params.code);
        if (!error && data.session?.user.app_metadata?.provider === "google") {
          trackSignInCompleted("google");
        }
        return error;
      }
      if (params.accessToken && params.refreshToken) {
        const { data, error } = await supabase.auth.setSession({
          access_token: params.accessToken,
          refresh_token: params.refreshToken,
        });
        if (!error && data.session?.user.app_metadata?.provider === "google") {
          trackSignInCompleted("google");
        }
        return error;
      }
    } catch (error) {
      return error instanceof Error ? error : new Error("Could not finish signing in.");
    }
    return null;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<Error | null> => {
    const redirectTo = getAuthRedirectUrl("/auth-callback");
    const isWeb = Platform.OS === "web";
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: !isWeb },
      });
      if (error) return error;
      // Web: the browser navigates to Google and returns to /auth-callback;
      // nothing else to do here.
      if (isWeb) return null;
      if (!data?.url) return new Error("Could not start Google sign-in.");
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === "cancel" || result.type === "dismiss") return null;
      if (result.type !== "success" || !result.url) {
        return new Error("Google sign-in did not finish. Please try again.");
      }
      return completeAuthCallbackFromUrl(result.url);
    } catch (error) {
      return error instanceof Error ? error : new Error("Could not start Google sign-in.");
    }
  }, [completeAuthCallbackFromUrl]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    return error;
  }, []);

  /**
   * Account deletion (v1.13.0): the server deletes Storage files + the auth
   * user first. Only after `{ ok: true }` do we clear the device keys and sign
   * out locally (`scope: "local"` drops the local session without depending on
   * the network — the user no longer exists server-side). A failure returns
   * early so no local state is wiped prematurely.
   */
  const deleteAccount = useCallback(async (): Promise<AccountDeletionResult> => {
    const result = await requestAccountDeletion();
    if (!result.ok) return result;

    // PII-free product analytics (v1.14.0): record the deletion once, before
    // the device keys are cleared and the local session is signed out.
    trackAccountDeleted();

    try {
      await clearKeepwellLocalKeys();
    } catch {
      // Best-effort device cleanup — the account is already deleted server-side.
    }

    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // The SIGNED_OUT listener still clears the in-memory session on failure.
    }

    return { ok: true };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    // Deep link back into the app (keepwell://reset-password); Supabase appends the
    // recovery tokens / code. Add this URL to Supabase Auth → Redirect URLs.
    const redirectTo = getAuthRedirectUrl("/reset-password");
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
      resendConfirmationEmail,
      signInWithGoogle,
      completeAuthCallbackFromUrl,
      pendingConfirmationEmail,
      setPendingConfirmationEmail,
      clearPendingConfirmationEmail,
      signOut,
      deleteAccount,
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
      resendConfirmationEmail,
      signInWithGoogle,
      completeAuthCallbackFromUrl,
      pendingConfirmationEmail,
      setPendingConfirmationEmail,
      clearPendingConfirmationEmail,
      signOut,
      deleteAccount,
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
