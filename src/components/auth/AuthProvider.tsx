"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  AUTH_EXPIRED_EVENT,
  clearStoredTokens,
  getStoredTokens,
  setStoredTokens,
} from "@/lib/auth-storage";
import type { RoleName, UserProfile } from "@/lib/types";

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasRole: (role: RoleName) => boolean;
  login: (identifier: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      return null;
    }
    try {
      const profile = await api.users.me();
      setUser(profile);
      return profile;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { accessToken } = getStoredTokens();
        if (accessToken) {
          const profile = await api.users.me();
          if (active) setUser(profile);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    const onExpired = () => {
      setUser(null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await api.auth.login({ identifier, password });
    setStoredTokens(result.accessToken, result.refreshToken);
    const profile = result.user ?? (await api.users.me());
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await api.auth.logout(refreshToken);
    } catch {
      // Ignore network/token errors during logout
    } finally {
      clearStoredTokens();
      setUser(null);
    }
  }, []);

  const hasRole = useCallback(
    (role: RoleName) => {
      return Boolean(user?.roles?.includes(role));
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      hasRole,
      login,
      logout,
      refreshUser,
    }),
    [user, isLoading, hasRole, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
