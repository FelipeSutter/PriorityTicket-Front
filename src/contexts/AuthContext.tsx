import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { setAuthToken, setOnUnauthorized } from "@/lib/api/http";
import { authService } from "@/lib/api/auth.service";
import { normalizeRole, RoleEnum, type LoginRequest, type LoginResponse } from "@/lib/api/models";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: RoleEnum;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<AuthUser>;
  logout: () => void;
  hasRole: (role: RoleEnum) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    setAuthToken(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(logout);
    return () => setOnUnauthorized(null);
  }, [logout]);

  const login = useCallback(async (credentials: LoginRequest) => {
    setIsLoading(true);
    try {
      const res: LoginResponse = await authService.login(credentials);
      const authUser: AuthUser = {
        id: res.userId,
        name: res.name,
        email: res.email,
        role: normalizeRole(res.role),
      };
      setAuthToken(res.token);
      setToken(res.token);
      setUser(authUser);
      return authUser;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: !!token && !!user,
      isLoading,
      login,
      logout,
      hasRole: (role: RoleEnum) => user?.role === role,
    }),
    [user, token, isLoading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}