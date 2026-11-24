import { apiRequest, normalizePaged } from "./http";
import { USE_MOCK } from "./config";
import { delay, genId, mockNow, mockState, mockVariables } from "./mock/db";
import {
  PriorityLevelEnum,
  StatusEnum,
  type CreateTicketRequest,
  type PagedResult,
  type PageRequest,
  type Ticket,
  type UpdateTicketRequest,
} from "./models";

function priorityFromScore(score: number): PriorityLevelEnum {
  if (score < 0) return PriorityLevelEnum.NAO_PRIORIZADO;
  switch (true) {
    case score >= 4.5:
      return PriorityLevelEnum.CRITICA;
    case score >= 3.5:
      return PriorityLevelEnum.ALTA;
    case score >= 2:
      return PriorityLevelEnum.MEDIA;
    default:
      return PriorityLevelEnum.BAIXA;
  }
}

export const ticketService = {
  create(payload: CreateTicketRequest) {
    if (USE_MOCK) {
      const user =
        mockState.users.find((u) => u.id === payload.userId) ??
        mockState.users[0];
      const id = genId("t");
      const variables = payload.variables.map((v) => {
        const def = mockVariables.find((x) => x.id === v.variableId);
        return {
          id: `tv-${id}-${v.variableId}`,
          ticketId: id,
          variableId: v.variableId,
          variableName: def?.name ?? "Variável",
          value: v.value,
          weightApplied: +(v.value * (def?.weight ?? 0)).toFixed(2),
          createdAt: mockNow(),
        };
      });

      const score = +variables
        .reduce((s, v) => s + v.weightApplied, 0)
        .toFixed(2);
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
        // Cria como "Pendente priorização" + "Não priorizado" e em seguida prioriza
        status: StatusEnum.PENDENTE_PRIORIZACAO,
        priorityLevel: PriorityLevelEnum.NAO_PRIORIZADO,
        priorityScore: 0,
        variables,
        createdAt: mockNow(),
        updatedAt: mockNow(),
      };
      // Priorização imediata (espelhando o back-end)
      ticket.priorityScore = score;
      ticket.priorityLevel = priorityFromScore(score);
      ticket.status = StatusEnum.ABERTO;
      mockState.tickets.unshift(ticket);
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

  listAll(params: PageRequest = {}): Promise<PagedResult<Ticket>> {
    const { page = 1, pageSize = 10 } = params;
    if (USE_MOCK) {
      const all = [...mockState.tickets].sort(
        (a, b) => b.priorityScore - a.priorityScore,
      );
      return delay(paginate<Ticket>(all, page, pageSize));
    }
    return apiRequest<unknown>(
      `/Ticket?page=${page}&pageSize=${pageSize}`,
    ).then((res) => normalizePaged<Ticket>(res, page, pageSize));
  },

  listMine(params: PageRequest = {}): Promise<PagedResult<Ticket>> {
    const { page = 1, pageSize = 10 } = params;
    if (USE_MOCK) {
      const uid = mockState.currentUserId;
      const mine = mockState.tickets
        .filter((t) => t.userId === uid)
        .sort((a, b) => b.priorityScore - a.priorityScore);
      return delay(paginate<Ticket>(mine, page, pageSize));
    }
    return apiRequest<unknown>(
      `/Ticket/user?page=${page}&pageSize=${pageSize}`,
    ).then((res) => normalizePaged<Ticket>(res, page, pageSize));
  },

  update(id: string, payload: UpdateTicketRequest) {
    if (USE_MOCK) {
      const t = mockState.tickets.find((x) => x.id === id);
      if (!t) return Promise.reject(new Error("Ticket não encontrado"));
      Object.assign(t, payload, { updatedAt: mockNow() });
      return delay(t);
    }
    return apiRequest<Ticket>(`/Ticket/${id}`, {
      method: "PUT",
      body: payload,
    });
  },
  /**
   * Altera status e (se necessário) atribui o ticket ao usuário atuante.
   * Regra: o criador do chamado NÃO pode assumi-lo.
   */
  changeStatus(id: string, status: StatusEnum, actingUserId: string) {
    if (USE_MOCK) {
      const t = mockState.tickets.find((x) => x.id === id);
      if (!t) return Promise.reject(new Error("Ticket não encontrado"));
      if (t.userId === actingUserId) {
        return Promise.reject(
          new Error(
            "O criador do chamado não pode assumi-lo nem alterar seu status.",
          ),
        );
      }
      if (t.userUpdatedId && t.userUpdatedId !== actingUserId) {
        return Promise.reject(
          new Error(
            "Este chamado já está atribuído a outro analista e não pode ser transferido.",
          ),
        );
      }
      const acting = mockState.users.find((u) => u.id === actingUserId);
      t.status = status;
      t.userUpdatedId = acting?.id ?? actingUserId;
      t.userUpdatedName = acting?.name ?? null;
      t.userUpdatedEmail = acting?.email ?? null;
      t.updatedAt = mockNow();
      return delay(t);
    }
    // Back-end espera { name, description, status } no PUT /Ticket/{id}
    return apiRequest<Ticket>(`/Ticket/${id}`).then((current) =>
      apiRequest<Ticket>(`/Ticket/${id}`, {
        method: "PUT",
        body: {
          name: current.name,
          description: current.description,
          status,
        },
      }),
    );
  },

  reprioritize(id: string) {
    if (USE_MOCK) {
      const t = mockState.tickets.find((x) => x.id === id);
      if (!t) return Promise.reject(new Error("Ticket não encontrado"));
      const score = +t.variables
        .reduce((s, v) => s + v.weightApplied, 0)
        .toFixed(2);
      t.priorityScore = score;
      t.priorityLevel = priorityFromScore(score);
      t.status = StatusEnum.REPRIORIZADO;
      t.updatedAt = mockNow();
      return delay(t);
    }
    return apiRequest<Ticket>(`/Ticket/${id}/reprioritize`, { method: "POST" });
  },

  remove(id: string) {
    if (USE_MOCK) {
      mockState.tickets = mockState.tickets.filter((x) => x.id !== id);
      return delay(undefined as void);
    }
    return apiRequest<void>(`/Ticket/${id}`, { method: "DELETE" });
  },
};

function paginate<T>(
  items: T[],
  page: number,
  pageSize: number,
): PagedResult<T> {
  const start = (page - 1) * pageSize;
  return normalizePaged<T>(
    {
      data: items.slice(start, start + pageSize),
      totalItems: items.length,
      page,
      pageSize,
    },
    page,
    pageSize,
  );
}
