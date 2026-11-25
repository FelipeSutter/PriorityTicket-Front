import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { RoleEnum } from "@/lib/api/models";
import type { ReactNode } from "react";

interface ProtectedRouteProps {
  children: ReactNode;
  roles?: RoleEnum[];
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth();

  // Sem sessão: vai para o login, que sempre leva para /chamados depois de entrar.
  // Links diretos (ex.: /chamados/:id) só abrem a página quando o usuário já está logado.
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (roles && user && !roles.includes(user.role)) {
    return <Navigate to="/chamados" replace />;
  }

  return <>{children}</>;
}