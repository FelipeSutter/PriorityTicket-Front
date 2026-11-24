import { apiRequest, normalizePaged } from "./http";
import { USE_MOCK } from "./config";
import { delay, genId, mockNow, mockState } from "./mock/db";
import type { PagedResult, PageRequest, Variable } from "./models";

export interface VariablePayload {
  name: string;
  description: string;
  weight: number;
}

export const variableService = {
  create(payload: VariablePayload) {
    if (USE_MOCK) {
      const v: Variable = {
        id: genId("v"),
        name: payload.name,
        description: payload.description,
        weight: payload.weight,
        createdAt: mockNow(),
        updatedAt: mockNow(),
      };
      mockState.variables.push(v);
      return delay(v);
    }
    return apiRequest<Variable>("/Variable", { method: "POST", body: payload });
  },
  get(id: string) {
    if (USE_MOCK) {
      const v = mockState.variables.find((x) => x.id === id);
      if (!v) return Promise.reject(new Error("Variável não encontrada"));
      return delay(v);
    }
    return apiRequest<Variable>(`/Variable/${id}`);
  },
  /** Lista completa de variáveis ativas (o back-end devolve um array) */
  list() {
    return variableService.listPaged({ pageSize: 1000 }).then((r) => r.data);
  },
  listPaged(params: PageRequest = {}): Promise<PagedResult<Variable>> {
    const { page = 1, pageSize = 10 } = params;
    if (USE_MOCK) {
      const all = [...mockState.variables].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
      const start = (page - 1) * pageSize;
      return delay(
        normalizePaged<Variable>(
          { data: all.slice(start, start + pageSize), totalItems: all.length, page, pageSize },
          page,
          pageSize,
        ),
      );
    }
    return apiRequest<unknown>(`/Variable/list?page=${page}&pageSize=${pageSize}`).then((res) =>
      normalizePaged<Variable>(res, page, pageSize),
    );
  },
  update(id: string, payload: VariablePayload) {
    if (USE_MOCK) {
      const v = mockState.variables.find((x) => x.id === id);
      if (!v) return Promise.reject(new Error("Variável não encontrada"));
      Object.assign(v, payload, { updatedAt: mockNow() });
      return delay(v);
    }
    return apiRequest<Variable>(`/Variable/${id}`, { method: "PUT", body: payload });
  },
  /** Exclusão lógica: a variável continua nos chamados já criados */
  remove(id: string) {
    if (USE_MOCK) {
      mockState.tickets.forEach((t) =>
        t.variables?.forEach((v) => {
          if (v.variableId === id) v.variableDeleted = true;
        }),
      );
      mockState.variables = mockState.variables.filter((x) => x.id !== id);
      return delay(undefined as void);
    }
    return apiRequest<void>(`/Variable/${id}`, { method: "DELETE" });
  },
};