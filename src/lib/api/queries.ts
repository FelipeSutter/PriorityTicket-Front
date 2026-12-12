import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./http";
import type { TicketListFilters } from "./models";

/**
 * Cache do front-end (React Query).
 *
 * Os dados ficam em memória por página aberta: ao voltar para uma tela já visitada, ela aparece
 * na hora e só é atualizada em segundo plano quando o dado passa de STALE_TIME. Toda alteração
 * (mudar status, repriorizar, comentar, editar variável...) invalida as chaves afetadas.
 * O back-end tem o próprio cache (Redis); este evita até a requisição.
 */
export const STALE_TIME_MS = 30_000;

export const queryKeys = {
  /** Tudo que envolve chamados: listagens, detalhes e históricos */
  tickets: ["tickets"] as const,
  ticketList: (scope: "all" | "mine", params: TicketListFilters & { page: number; pageSize: number }) =>
    ["tickets", "list", scope, params] as const,
  ticket: (id: string) => ["tickets", "detail", id] as const,
  ticketHistory: (id: string) => ["tickets", "history", id] as const,
  /** Dashboards ficam sob "tickets": qualquer alteração de chamado também os atualiza */
  dashboardOverview: (days: number | null) => ["tickets", "dashboard", "overview", days] as const,
  modelComparison: (days: number | null) => ["tickets", "dashboard", "comparison", days] as const,
  comments: (ticketId: string) => ["comments", ticketId] as const,
  /** Variáveis ativas (criação de chamado e prévia da repriorização) */
  activeVariables: ["variables", "active"] as const,
  variablesPage: (page: number, pageSize: number, search = "") =>
    ["variables", "page", page, pageSize, search] as const,
  variables: ["variables"] as const,
  usersPage: (page: number, pageSize: number, search = "") =>
    ["users", "page", page, pageSize, search] as const,
  users: ["users"] as const,
};

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        gcTime: 5 * 60_000,
        // Erros de regra/permissão (4xx) não melhoram tentando de novo
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 2,
      },
    },
  });
}

/**
 * Depois de qualquer gravação que mexa em chamados: listagens, detalhes e históricos voltam a ser
 * buscados (os que estão na tela, imediatamente; os demais, quando forem abertos).
 */
export function invalidateTickets(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: queryKeys.tickets });
}
