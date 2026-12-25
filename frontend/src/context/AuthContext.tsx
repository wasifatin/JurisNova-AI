"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export interface UserSession {
  id: string;
  email: string;
  full_name: string;
  system_role: string;
  organization_id?: string;
  organization_name?: string;
}

interface AuthContextType {
  user: UserSession | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => void;
  setUser: (u: UserSession | null) => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => {},
  logout: () => {},
  setUser: () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const savedUser = localStorage.getItem("jurisnova_user");
      const token = localStorage.getItem("jurisnova_token");
      if (savedUser && token) {
        try {
          setUser(JSON.parse(savedUser));
        } catch {
          localStorage.removeItem("jurisnova_user");
          localStorage.removeItem("jurisnova_token");
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email: string, pass: string) => {
    const res = await apiFetch<import("@/lib/contracts").Session>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: email.trim(), password: pass }),
    });

    if (res.access_token) {
      localStorage.setItem("jurisnova_token", res.access_token);
      localStorage.setItem("jurisnova_user", JSON.stringify(res.user));
      setUser(res.user);
      return;
    }
    throw new Error("No session returned");
  };

  const logout = () => {
    localStorage.removeItem("jurisnova_token");
    localStorage.removeItem("jurisnova_user");
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, logout, setUser }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
