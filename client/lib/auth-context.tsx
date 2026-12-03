'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from './api';

export interface AuthUser {
  id: string;
  email: string;
  role: 'ADMIN' | 'CREATOR';
  githubUsername: string | null;
  githubId: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface PortfolioSummary {
  id: string;
  slug: string;
  status: string;
  lastSyncedAt?: string | null;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

interface MeResponse {
  user: AuthUser;
  portfolio: PortfolioSummary | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  portfolioSummary: PortfolioSummary | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (email: string, password: string, githubUsername?: string) => Promise<AuthUser>;
  logout: () => void;
  refreshMe: () => Promise<MeResponse | null>;
  setTokenAndRefresh: (newToken: string) => Promise<MeResponse | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Make AuthProvider idempotent if mounted both in root layout and sub-layouts
  const parentContext = useContext(AuthContext);
  if (parentContext) {
    return <>{children}</>;
  }

  return <AuthProviderInner>{children}</AuthProviderInner>;
}

function AuthProviderInner({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [portfolioSummary, setPortfolioSummary] = useState<PortfolioSummary | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshMe = useCallback(async (overrideToken?: string): Promise<MeResponse | null> => {
    const activeToken = overrideToken ?? getStoredToken();
    if (!activeToken) {
      setUser(null);
      setPortfolioSummary(null);
      setToken(null);
      setLoading(false);
      return null;
    }

    try {
      const data = await apiFetch<MeResponse>('/auth/me', { token: activeToken });
      setUser(data.user);
      setPortfolioSummary(data.portfolio);
      setToken(activeToken);
      return data;
    } catch {
      clearStoredToken();
      setUser(null);
      setPortfolioSummary(null);
      setToken(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const res = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        token: null,
      });
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      await refreshMe(res.token);
      return res.user;
    },
    [refreshMe],
  );

  const register = useCallback(
    async (email: string, password: string, githubUsername?: string): Promise<AuthUser> => {
      const res = await apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          ...(githubUsername ? { githubUsername } : {}),
        }),
        token: null,
      });
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      await refreshMe(res.token);
      return res.user;
    },
    [refreshMe],
  );

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setPortfolioSummary(null);
    setToken(null);
  }, []);

  const setTokenAndRefresh = useCallback(
    async (newToken: string): Promise<MeResponse | null> => {
      setStoredToken(newToken);
      setToken(newToken);
      return refreshMe(newToken);
    },
    [refreshMe],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        portfolioSummary,
        token,
        loading,
        login,
        register,
        logout,
        refreshMe,
        setTokenAndRefresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
