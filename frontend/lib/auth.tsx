"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { api, ApiError, type ApiOptions } from "./api";
import type { AuthSession, AuthUser, RegisterResult, RoleName } from "./types";

type RegisterInput = {
  name: string;
  email: string;
  password: string;
  role: Extract<RoleName, "EVENT_ORGANIZER" | "ATTENDEE" | "VENUE_MANAGER">;
  phone?: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  /** Creates the account. The user is not signed in until the email is verified. */
  register: (input: RegisterInput) => Promise<RegisterResult>;
  /** Checks the emailed code. On success the user is signed in. */
  verifyEmail: (email: string, code: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: AuthUser) => void;
  /** Authenticated request. Refreshes the session once if the access token expired. */
  request: <T>(path: string, options?: Omit<ApiOptions, "token">) => Promise<T>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const tokenRef = useRef<string | null>(null);
  const refreshInFlight = useRef<Promise<AuthSession> | null>(null);

  const applySession = useCallback((session: AuthSession | null) => {
    tokenRef.current = session?.accessToken ?? null;
    setUser(session?.user ?? null);
    setAccessToken(session?.accessToken ?? null);
  }, []);

  /**
   * Only one refresh request is ever in flight. Refresh tokens rotate, so two
   * concurrent refreshes (React Strict Mode runs effects twice in development,
   * and several requests can fail with 401 at once) would make the server see a
   * reused token and sign the user out everywhere.
   */
  const refreshSession = useCallback((): Promise<AuthSession> => {
    if (!refreshInFlight.current) {
      refreshInFlight.current = api<AuthSession>("/auth/refresh", {
        method: "POST",
      })
        .then((session) => {
          applySession(session);
          return session;
        })
        .catch((error: unknown) => {
          applySession(null);
          throw error;
        })
        .finally(() => {
          refreshInFlight.current = null;
        });
    }
    return refreshInFlight.current;
  }, [applySession]);

  useEffect(() => {
    let active = true;
    refreshSession()
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [refreshSession]);

  const request = useCallback(
    async <T,>(
      path: string,
      options: Omit<ApiOptions, "token"> = {},
    ): Promise<T> => {
      try {
        return await api<T>(path, { ...options, token: tokenRef.current });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          const session = await refreshSession();
          return api<T>(path, { ...options, token: session.accessToken });
        }
        throw error;
      }
    },
    [refreshSession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      ready,
      request,
      updateUser: setUser,
      async login(email, password) {
        applySession(
          await api<AuthSession>("/auth/login", {
            method: "POST",
            body: { email, password },
          }),
        );
      },
      async register(input) {
        return api<RegisterResult>("/auth/register", { method: "POST", body: input });
      },
      async verifyEmail(email, code) {
        applySession(
          await api<AuthSession>("/auth/verify-email", {
            method: "POST",
            body: { email, code },
          }),
        );
      },
      async resendVerification(email) {
        await api<void>("/auth/resend-verification", { method: "POST", body: { email } });
      },
      async logout() {
        try {
          await api<void>("/auth/logout", { method: "POST" });
        } finally {
          applySession(null);
        }
      },
    }),
    [accessToken, applySession, ready, request, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const subscribeNever = () => () => {};

/**
 * True only after the component has hydrated. During hydration React uses the
 * server snapshot (false), so the first client render matches the server HTML.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  const hydrated = useHydrated();
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  // The server always renders the signed-out, not-ready state. A Suspense
  // boundary can hydrate after the session check finished, so each consumer
  // reports that same state until it has hydrated itself.
  return hydrated
    ? value
    : { ...value, ready: false, user: null, accessToken: null };
}
