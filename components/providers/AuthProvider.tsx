"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/fetcher";
import type { SessionUser } from "@/lib/types";

type RegisterInput = { username: string; password: string; fullName: string; farmName?: string };

type Ctx = {
  user: SessionUser | null;
  loading: boolean;
  demoLogin: boolean;
  refresh: () => Promise<void>;
  login: (username: string, password: string) => Promise<SessionUser>;
  register: (input: RegisterInput) => Promise<SessionUser>;
  loginDemo: (account: "farmer1" | "admin") => Promise<SessionUser>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

type Me = { user: SessionUser | null; demoLogin: boolean };

/**
 * Session state comes from GET /api/auth/me (client-side), so the root layout never
 * reads cookies() and the static shell keeps prerendering with cacheComponents.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoLogin, setDemoLogin] = useState(false);

  const refresh = useCallback(
    () =>
      api<Me>("/api/auth/me")
        .then((me) => {
          setUser(me.user);
          setDemoLogin(me.demoLogin);
        })
        .catch(() => setUser(null))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<Ctx>(() => {
    const signedIn = (r: { user: SessionUser }) => {
      setUser(r.user);
      return r.user;
    };
    return {
      user,
      loading,
      demoLogin,
      refresh,
      login: (username, password) =>
        api<{ user: SessionUser }>("/api/auth/login", { method: "POST", json: { username, password } }).then(signedIn),
      register: (input) =>
        api<{ user: SessionUser }>("/api/auth/register", { method: "POST", json: input }).then(signedIn),
      loginDemo: (account) =>
        api<{ user: SessionUser }>("/api/auth/demo", { method: "POST", json: { account } }).then(signedIn),
      logout: async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => {});
        setUser(null);
      },
    };
  }, [user, loading, demoLogin, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
