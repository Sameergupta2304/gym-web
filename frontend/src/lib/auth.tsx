import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { api, clearSession, getRefreshToken, setAccessToken, setRefreshToken } from "./api";
import type { User } from "./types";

interface LoginPayload {
  access: string;
  refresh: string;
  user: User;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const me = await api.get<User>("/auth/me/");
    setUser(me);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const refresh = getRefreshToken();
      if (!refresh) {
        setLoading(false);
        return;
      }
      try {
        const data = await api.post<{ access: string; refresh?: string }>(
          "/auth/refresh/",
          { refresh },
          { auth: false },
        );
        if (cancelled) return;
        setAccessToken(data.access);
        if (data.refresh) setRefreshToken(data.refresh);
        const me = await api.get<User>("/auth/me/");
        if (!cancelled) setUser(me);
      } catch {
        clearSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener("growup:logout", onLogout);
    return () => window.removeEventListener("growup:logout", onLogout);
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await api.post<LoginPayload>(
      "/auth/login/",
      { identifier, password },
      { auth: false },
    );
    setAccessToken(data.access);
    setRefreshToken(data.refresh);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const refresh = getRefreshToken();
    try {
      if (refresh) await api.post("/auth/logout/", { refresh });
    } catch {
      // Best effort: clear locally even if the server call fails.
    } finally {
      clearSession();
      setUser(null);
      window.dispatchEvent(new Event("growup:logout"));
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, setUser, refreshUser }),
    [user, loading, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function homeForUser(user: User | null): string {
  if (!user) return "/login";
  if (user.role === "admin") return "/admin/dashboard";
  if (user.role === "receptionist") return "/reception/dashboard";
  if (user.role === "trainer") return "/admin/workouts";
  if (user.status !== "active") return "/pending";
  return "/member/dashboard";
}
