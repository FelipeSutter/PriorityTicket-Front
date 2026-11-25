import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setAuthToken, setOnUnauthorized } from "@/lib/api/http";
import { authService } from "@/lib/api/auth.service";
import { normalizeRole, RoleEnum, type LoginRequest, type LoginResponse } from "@/lib/api/models";
import { USE_MOCK } from "@/lib/api/config";
import { mockState } from "@/lib/api/mock/db";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: RoleEnum;
}

interface StoredSession {
  user: AuthUser;
  token: string;
  expiresAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<AuthUser>;
  logout: () => void;
  /** Atualiza os dados do usuário logado (ex.: após editar o perfil) */
  updateUser: (changes: Partial<Pick<AuthUser, "name" | "email">>) => void;
  hasRole: (role: RoleEnum) => boolean;
}

/**
 * A sessão fica em sessionStorage: sobrevive ao recarregar a página,
 * mas é descartada ao fechar a aba ou quando o token expira.
 */
const SESSION_KEY = "priorityticket.session";

function readSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as StoredSession;
    if (!session.token || new Date(session.expiresAt).getTime() <= Date.now()) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function writeSession(session: StoredSession | null) {
  if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else sessionStorage.removeItem(SESSION_KEY);
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(() => {
    const restored = readSession();
    setAuthToken(restored?.token ?? null);
    if (USE_MOCK && restored) {
      // No mock, o "usuário logado" vive em memória: restaura após recarregar a página
      if (!mockState.users.some((u) => u.id === restored.user.id)) {
        mockState.users.push({ ...restored.user, createdAt: restored.expiresAt, updatedAt: restored.expiresAt });
      }
      mockState.currentUserId = restored.user.id;
    }
    return restored;
  });
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();

  const applySession = useCallback(
    (next: StoredSession | null) => {
      setAuthToken(next?.token ?? null);
      writeSession(next);
      // Login/logout: descarta o cache do front, para um usuário nunca ver dados carregados por outro
      queryClient.clear();
      setSession(next);
    },
    [queryClient],
  );

  const logout = useCallback(() => applySession(null), [applySession]);

  useEffect(() => {
    setOnUnauthorized(logout);
    return () => setOnUnauthorized(null);
  }, [logout]);

  // Desloga automaticamente quando o token expira
  useEffect(() => {
    if (!session) return;
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    const timer = window.setTimeout(logout, Math.max(0, ms));
    return () => window.clearTimeout(timer);
  }, [session, logout]);

  const login = useCallback(
    async (credentials: LoginRequest) => {
      setIsLoading(true);
      try {
        const res: LoginResponse = await authService.login(credentials);
        const authUser: AuthUser = {
          id: res.userId,
          name: res.name,
          email: res.email,
          role: normalizeRole(res.role),
        };
        applySession({ user: authUser, token: res.token, expiresAt: res.expiresAt });
        return authUser;
      } finally {
        setIsLoading(false);
      }
    },
    [applySession],
  );

  const updateUser = useCallback(
    (changes: Partial<Pick<AuthUser, "name" | "email">>) => {
      setSession((current) => {
        if (!current) return current;
        const next = { ...current, user: { ...current.user, ...changes } };
        writeSession(next);
        return next;
      });
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: !!session,
      isLoading,
      login,
      logout,
      updateUser,
      hasRole: (role: RoleEnum) => session?.user.role === role,
    }),
    [session, isLoading, login, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
