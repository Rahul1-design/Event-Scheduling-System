"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, type ApiOptions } from "./api";
import type { AuthSession, AuthUser, RoleName } from "./types";

type RegisterInput = {
  name: string;
  email: string;
  password: string;
  role: Extract<RoleName, "EVENT_ORGANIZER" | "ATTENDEE">;
  phone?: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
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
      refreshInFlight.current = api<AuthSession>("/auth/refresh", { method: "POST" })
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
    async <T,>(path: string, options: Omit<ApiOptions, "token"> = {}): Promise<T> => {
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
        applySession(await api<AuthSession>("/auth/login", { method: "POST", body: { email, password } }));
      },
      async register(input) {
        applySession(await api<AuthSession>("/auth/register", { method: "POST", body: input }));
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

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return value;
}
