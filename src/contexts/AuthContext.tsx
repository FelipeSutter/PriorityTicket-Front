import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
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
 * A sessão fica em localStorage: vale para todas as abas do navegador, sobrevive ao recarregar
 * a página e ao fechar o navegador, e é descartada no logout ou quando o token expira.
 * Login/logout em uma aba é replicado nas outras pelo evento "storage".
 */
const SESSION_KEY = "priorityticket.session";

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as StoredSession;
    if (!session.token || new Date(session.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function writeSession(session: StoredSession | null) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

/** No mock, o "usuário logado" vive em memória: restaura após recarregar a página ou trocar de aba */
function restoreMockUser(session: StoredSession | null) {
  if (!USE_MOCK || !session) return;
  if (!mockState.users.some((u) => u.id === session.user.id)) {
    mockState.users.push({ ...session.user, createdAt: session.expiresAt, updatedAt: session.expiresAt });
  }
  mockState.currentUserId = session.user.id;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(() => {
    // Versões anteriores guardavam a sessão por aba (sessionStorage): descarta o resto dela
    sessionStorage.removeItem(SESSION_KEY);
    const restored = readSession();
    setAuthToken(restored?.token ?? null);
    restoreMockUser(restored);
    return restored;
  });
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Sessão atual para o listener de outras abas (evita depender do estado dentro do evento)
  const sessionRef = useRef(session);
  sessionRef.current = session;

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

  // Outra aba fez login, logout ou editou o perfil: esta aba acompanha
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SESSION_KEY && e.key !== null) return;
      const next = readSession();
      const current = sessionRef.current;
      const sameUser = !!current && !!next && current.user.id === next.user.id;
      setAuthToken(next?.token ?? null);
      restoreMockUser(next);
      if (!sameUser) {
        // Saiu ou entrou outra pessoa: nada do usuário anterior pode continuar na tela
        queryClient.clear();
        if (next) navigate("/chamados", { replace: true });
      }
      setSession(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [queryClient, navigate]);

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
