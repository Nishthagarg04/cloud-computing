import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";

import { authService } from "../authService.js";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  error: string | null;
  retryProfile: () => void;
  signIn: () => Promise<User | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let revision = 0;
    void authService.completeRedirectSignIn().catch((cause: unknown) => {
      console.error("Unable to complete redirected sign-in.", cause);
      if (active) {
        setError("We couldn't complete Google sign-in. Please retry or sign out.");
        setLoading(false);
      }
    });
    const unsubscribe = authService.onStateChanged((nextUser) => {
      const currentRevision = ++revision;
      setUser(null);
      setError(null);
      setLoading(Boolean(nextUser));
      if (!nextUser) return;

      void authService.initializeProfile().then(() => {
        if (active && currentRevision === revision) {
          setUser(nextUser);
          setLoading(false);
        }
      }).catch((cause: unknown) => {
        console.error("Unable to initialize your profile.", cause);
        if (active && currentRevision === revision) {
          setError("We couldn't prepare your account. Please retry or sign out.");
          setLoading(false);
        }
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [attempt]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      error,
      retryProfile: () => setAttempt((value) => value + 1),
      signIn: authService.signIn,
      signOut: authService.signOut,
    }),
    [user, loading, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }

  return context;
}
