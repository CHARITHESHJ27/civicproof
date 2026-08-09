'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { CivicProofApi } from '@/lib/api';

export interface UserSession {
  id?: number;
  username: string;
  role: 'citizen' | 'reviewer' | 'admin';
  email?: string;
  full_name?: string;
}

interface AuthContextType {
  user: UserSession | null;
  role: 'citizen' | 'reviewer' | 'admin';
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (data: { email: string; username: string; password: string; full_name?: string; role?: string }) => Promise<void>;
  logout: () => void;
  switchDemoRole: (targetRole: 'citizen' | 'reviewer' | 'admin') => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check saved session or cookie
    const savedUser = typeof window !== 'undefined' ? localStorage.getItem('civicproof_user') : null;
    const savedToken = typeof window !== 'undefined' ? localStorage.getItem('civicproof_token') : null;

    if (savedUser && savedToken) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        CivicProofApi.setToken(savedToken);
      } catch (e) {
        console.warn('Failed to parse saved user', e);
      }
    } else {
      // Auto login citizen demo by default if none
      switchDemoRole('citizen').catch(console.warn);
    }
    setIsLoading(false);
  }, []);

  const login = async (username: string, password: string) => {
    setIsLoading(true);
    try {
      const data = await CivicProofApi.login(username, password);
      const sessionUser: UserSession = {
        id: data.user_id,
        username: data.username,
        role: data.role as any,
      };
      setUser(sessionUser);
      if (typeof window !== 'undefined') {
        localStorage.setItem('civicproof_user', JSON.stringify(sessionUser));
        document.cookie = `access_token=${data.access_token}; path=/; SameSite=Lax`;
        if (data.refresh_token) {
          localStorage.setItem('civicproof_refresh_token', data.refresh_token);
          document.cookie = `refresh_token=${data.refresh_token}; path=/; SameSite=Lax`;
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: { email: string; username: string; password: string; full_name?: string; role?: string }) => {
    setIsLoading(true);
    try {
      await CivicProofApi.register(data);
      // Auto login after registration
      await login(data.username, data.password);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    CivicProofApi.setToken('');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('civicproof_user');
      localStorage.removeItem('civicproof_token');
      localStorage.removeItem('civicproof_refresh_token');
      document.cookie = 'access_token=; Max-Age=0; path=/;';
      document.cookie = 'refresh_token=; Max-Age=0; path=/;';
    }
    CivicProofApi.logout().catch(() => {});
  };

  const switchDemoRole = async (targetRole: 'citizen' | 'reviewer' | 'admin') => {
    if (targetRole === 'reviewer') {
      await login('moderator_priya', 'ReviewerPass123!');
    } else if (targetRole === 'admin') {
      await login('admin', 'AdminPass123!');
    } else {
      await login('citizen_rahul', 'CitizenPass123!');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || 'citizen',
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        switchDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
