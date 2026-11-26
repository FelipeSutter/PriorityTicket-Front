import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import Register from "./pages/Register.tsx";
import Tickets from "./pages/Tickets.tsx";
import TicketDetail from "./pages/TicketDetail.tsx";
import CreateTicket from "./pages/CreateTicket.tsx";
import AdminVariables from "./pages/AdminVariables.tsx";
import AdminUsers from "./pages/AdminUsers.tsx";
import DashboardOverview from "./pages/DashboardOverview.tsx";
import ModelComparison from "./pages/ModelComparison.tsx";
import { RoleEnum } from "@/lib/api/models";
import { createQueryClient } from "@/lib/api/queries";

const queryClient = createQueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/register" element={<Register />} />

            {/* Área autenticada */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/chamados" element={<Tickets />} />
              <Route path="/chamados/novo" element={<CreateTicket />} />
              <Route path="/chamados/:id" element={<TicketDetail />} />
              <Route
                path="/admin/variaveis"
                element={
                  <ProtectedRoute roles={[RoleEnum.Admin]}>
                    <AdminVariables />
                  </ProtectedRoute>
                }
              />
              <Route path="/dashboards" element={<Navigate to="/dashboards/gerais" replace />} />
              <Route
                path="/dashboards/gerais"
                element={
                  <ProtectedRoute roles={[RoleEnum.Admin, RoleEnum.Manager]}>
                    <DashboardOverview />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboards/comparacao"
                element={
                  <ProtectedRoute roles={[RoleEnum.Admin, RoleEnum.Manager]}>
                    <ModelComparison />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/usuarios"
                element={
                  <ProtectedRoute roles={[RoleEnum.Admin]}>
                    <AdminUsers />
                  </ProtectedRoute>
                }
              />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
