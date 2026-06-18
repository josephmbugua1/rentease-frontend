"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { AuthUser, Role } from "@/types";

const AUTH_USER_KEY = "rentease.auth.user";
const AUTH_TOKEN_KEY = "rentease.auth.token";
const LEGACY_USER_KEY = "user";
const LEGACY_TOKEN_KEY = "token";

interface AuthContextValue {
  user: AuthUser | null;
  isReady: boolean;
  login: (user: AuthUser) => void;
  logout: () => void;
  isRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(AUTH_USER_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as AuthUser;
        setUser(parsed);
      }

      // Always clear generic keys to prevent cross-app role leakage.
      localStorage.removeItem(LEGACY_USER_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch {
      localStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(LEGACY_USER_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
      setUser(null);
    } finally {
      setIsReady(true);
    }
  }, []);

  const login = (u: AuthUser) => {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(u));
    localStorage.setItem(AUTH_TOKEN_KEY, u.token);

    setUser(u);
  };

  const logout = () => {
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    setUser(null);
    window.location.href = "/auth/login";
  };

  const isRole = (...roles: Role[]) => !!user && roles.includes(user.role);

  return (
    <AuthContext.Provider value={{ user, isReady, login, logout, isRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
