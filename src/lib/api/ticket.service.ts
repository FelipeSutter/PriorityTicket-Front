import { apiRequest, normalizePaged } from "./http";
import { USE_MOCK } from "./config";
import { addMockLog, delay, genId, mockNow, mockState, rankTickets } from "./mock/db";
import { calculateScore, priorityFromScore } from "./priority";
import {
  FINAL_STATUSES,
  FINISHED_STATUSES,
  RoleEnum,
  StatusEnum,
  type CreateTicketRequest,
  type PagedResult,
  type PageRequest,
  type Ticket,
  type TicketListFilters,
  type TicketStatusLog,
  type UpdateTicketRequest,
} from "./models";

type ListParams = PageRequest & TicketListFilters;

/** Monta a query string de paginação + filtros (filtros vazios não são enviados) */
function buildQuery({ page = 1, pageSize = 10, status, priorityLevel, search }: ListParams) {
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status !== undefined) qs.set("status", String(status));
  if (priorityLevel !== undefined) qs.set("priorityLevel", String(priorityLevel));
  if (search?.trim()) qs.set("search", search.trim());
  return qs.toString();
}

/** Aplica no mock os mesmos filtros que o back-end aplica no banco */
function applyMockFilters(items: Ticket[], { status, priorityLevel, search }: TicketListFilters) {
  const term = search?.trim().toLowerCase();
  return items.filter(
    (t) =>
      (status === undefined || t.status === status) &&
      (priorityLevel === undefined || t.priorityLevel === priorityLevel) &&
      (!term ||
        t.name.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term)),
  );
}

function mockCurrentUser() {
  return mockState.users.find((u) => u.id === mockState.currentUserId);
}

export const ticketService = {
  create(payload: CreateTicketRequest) {
    if (USE_MOCK) {
      const user = mockCurrentUser() ?? mockState.users[0];
      const id = genId("t");
      const variables = payload.variables.map((v) => {
        const def = mockState.variables.find((x) => x.id === v.variableId);
        return {
          id: `tv-${id}-${v.variableId}`,
          ticketId: id,
          variableId: v.variableId,
          variableName: def?.name ?? "Variável",
          value: v.value,
          // Igual ao back-end: guarda o PESO da variável no momento da criação
          weightApplied: def?.weight ?? 0,
          variableDeleted: false,
          createdAt: mockNow(),
        };
      });

      const score = calculateScore(variables.map((v) => ({ value: v.value, weight: v.weightApplied })));
      const ticket: Ticket = {
        id,
        name: payload.name,
        description: payload.description,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userUpdatedId: null,
        userUpdatedName: null,
        userUpdatedEmail: null,
        // O back-end cria como "Pendente priorização" e prioriza em segundo plano;
        // no mock a priorização é imediata.
        status: StatusEnum.ABERTO,
        priorityLevel: priorityFromScore(score),
        priorityScore: score,
        variables,
        createdAt: mockNow(),
        updatedAt: mockNow(),
      };
      mockState.tickets.unshift(ticket);
      // Abertura e priorização (imediata no mock) são mudanças do sistema
      addMockLog(id, StatusEnum.PENDENTE_PRIORIZACAO, null);
      addMockLog(id, StatusEnum.ABERTO, null);
      return delay(ticket);
    }
    return apiRequest<Ticket>("/Ticket", { method: "POST", body: payload });
  },

  get(id: string) {
    if (USE_MOCK) {
      const t = mockState.tickets.find((x) => x.id === id);
      if (!t) return Promise.reject(new Error("Ticket não encontrado"));
      return delay(t);
    }
    return apiRequest<Ticket>(`/Ticket/${id}`);
  },

  /** Ranking com todos os chamados (Analista/Admin) */
  listAll(params: ListParams = {}): Promise<PagedResult<Ticket>> {
    const { page = 1, pageSize = 10 } = params;
    if (USE_MOCK) {
      const all = rankTickets(applyMockFilters(mockState.tickets, params));
      return delay(paginate<Ticket>(all, page, pageSize));
    }
    return apiRequest<unknown>(`/Ticket?${buildQuery(params)}`).then((res) =>
      normalizePaged<Ticket>(res, page, pageSize),
    );
  },

  /** Chamados criados pelo usuário autenticado */
  listMine(params: ListParams = {}): Promise<PagedResult<Ticket>> {
    const { page = 1, pageSize = 10 } = params;
    if (USE_MOCK) {
      const mine = mockState.tickets.filter((t) => t.userId === mockState.currentUserId);
      return delay(paginate<Ticket>(rankTickets(applyMockFilters(mine, params)), page, pageSize));
    }
    return apiRequest<unknown>(`/Ticket/user?${buildQuery(params)}`).then((res) =>
      normalizePaged<Ticket>(res, page, pageSize),
    );
  },

  update(id: string, payload: UpdateTicketRequest) {
    if (USE_MOCK) {
      const t = mockState.tickets.find((x) => x.id === id);
      if (!t) return Promise.reject(new Error("Ticket não encontrado"));
      Object.assign(t, payload, { updatedAt: mockNow() });
      return delay(t);
    }
    return apiRequest<Ticket>(`/Ticket/${id}`, { method: "PUT", body: payload });
  },

  /**
   * Altera o status e atribui o chamado a quem alterou.
   * Regras (validadas também pela API): só Analista/Admin; o criador não pode assumi-lo;
   * um chamado já atribuído não pode ser transferido; Fechado e Cancelado são definitivos;
   * "Aberto" devolve o chamado para a fila, sem analista responsável.
   */
  changeStatus(id: string, status: StatusEnum, actingUserId: string) {
    if (USE_MOCK) {
      const t = mockState.tickets.find((x) => x.id === id);
      if (!t) return Promise.reject(new Error("Ticket não encontrado"));
      const acting = mockState.users.find((u) => u.id === actingUserId);
      if (!acting || acting.role === RoleEnum.User) {
        return Promise.reject(new Error("Somente analistas e administradores podem atualizar chamados."));
      }
      if (FINAL_STATUSES.includes(t.status)) {
        return Promise.reject(new Error("Chamados fechados ou cancelados não podem mais ser alterados."));
      }
      if (t.userId === actingUserId) {
        return Promise.reject(new Error("O criador do chamado não pode assumi-lo nem alterar seu status."));
      }
      if (t.userUpdatedId && t.userUpdatedId !== actingUserId) {
        return Promise.reject(
          new Error("Este chamado já está atribuído a outro analista e não pode ser transferido."),
        );
      }
      const release = status === StatusEnum.ABERTO;
      if (status !== t.status) addMockLog(t.id, status, acting.id);
      t.status = status;
      t.userUpdatedId = release ? null : acting.id;
      t.userUpdatedName = release ? null : acting.name;
      t.userUpdatedEmail = release ? null : acting.email;
      t.updatedAt = mockNow();
      return delay(t);
    }
    // O back-end espera { name, description, status } no PUT /Ticket/{id}
    return apiRequest<Ticket>(`/Ticket/${id}`).then((current) =>
      apiRequest<Ticket>(`/Ticket/${id}`, {
        method: "PUT",
        body: { name: current.name, description: current.description, status },
      }),
    );
  },

  /**
   * Recalcula a prioridade com os pesos atuais das variáveis (Analista/Admin).
   * Chamados pendentes de priorização ou finalizados não podem ser repriorizados.
   */
  reprioritize(id: string) {
    if (USE_MOCK) {
      const t = mockState.tickets.find((x) => x.id === id);
      if (!t) return Promise.reject(new Error("Ticket não encontrado"));
      if (t.status === StatusEnum.PENDENTE_PRIORIZACAO) {
        return Promise.reject(new Error("O chamado ainda está aguardando a primeira priorização."));
      }
      if (FINISHED_STATUSES.includes(t.status)) {
        return Promise.reject(
          new Error("Chamados resolvidos, fechados ou cancelados não podem ser repriorizados."),
        );
      }
      // Igual ao back-end: usa o peso atual (ou o último aplicado, se a variável foi excluída)
      // e atualiza weightApplied, para que Σ(nota × peso aplicado) continue igual ao score.
      (t.variables ?? []).forEach((v) => {
        v.weightApplied = mockState.variables.find((x) => x.id === v.variableId)?.weight ?? v.weightApplied;
      });
      const score = calculateScore(
        (t.variables ?? []).map((v) => ({ value: v.value, weight: v.weightApplied })),
      );
      t.priorityScore = score;
      t.priorityLevel = priorityFromScore(score);
      if (t.status !== StatusEnum.REPRIORIZADO) addMockLog(t.id, StatusEnum.REPRIORIZADO, mockState.currentUserId);
      t.status = StatusEnum.REPRIORIZADO;
      t.updatedAt = mockNow();
      return delay(t);
    }
    return apiRequest<Ticket>(`/Ticket/${id}/reprioritize`, { method: "POST" });
  },

  /** Histórico de status do chamado (quem fez cada mudança e o período de cada status) */
  history(id: string): Promise<TicketStatusLog[]> {
    if (USE_MOCK) {
      return delay(mockState.logs.filter((l) => l.ticketId === id));
    }
    return apiRequest<TicketStatusLog[]>(`/Ticket/${id}/history`);
  },

  remove(id: string) {
    if (USE_MOCK) {
      mockState.tickets = mockState.tickets.filter((x) => x.id !== id);
      return delay(undefined as void);
    }
    return apiRequest<void>(`/Ticket/${id}`, { method: "DELETE" });
  },
};

function paginate<T>(items: T[], page: number, pageSize: number): PagedResult<T> {
  const start = (page - 1) * pageSize;
  return normalizePaged<T>(
    { data: items.slice(start, start + pageSize), totalItems: items.length, page, pageSize },
    page,
    pageSize,
  );
}
