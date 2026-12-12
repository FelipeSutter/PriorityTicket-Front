import { apiRequest, normalizePaged } from "./http";
import { USE_MOCK } from "./config";
import { delay, genId, mockNow, mockState } from "./mock/db";
import { filterBySearch } from "@/lib/utils/search";
import type {
  ChangePasswordRequest,
  PagedResult,
  PageRequest,
  RegisterRequest,
  UpdateUserRequest,
  User,
} from "./models";

export const userService = {
  register(payload: RegisterRequest) {
    if (USE_MOCK) {
      const u: User = {
        id: genId("u"),
        name: payload.name,
        email: payload.email,
        role: payload.role,
        createdAt: mockNow(),
        updatedAt: mockNow(),
      };
      mockState.users.push(u);
      return delay(u);
    }
    return apiRequest<User>("/User/register", {
      method: "POST",
      body: payload,
    });
  },
  get(id: string) {
    if (USE_MOCK) {
      const u = mockState.users.find((x) => x.id === id);
      if (!u) return Promise.reject(new Error("Usuário não encontrado"));
      return delay(u);
    }
    return apiRequest<User>(`/User/${id}`);
  },
  /** Lista completa (o back-end devolve um array, sem paginação no servidor) */
  list() {
    return userService.listPaged({ pageSize: 1000 }).then((r) => r.data);
  },
  listPaged(params: PageRequest = {}): Promise<PagedResult<User>> {
    const { page = 1, pageSize = 10, search } = params;
    const byNameOrEmail = (u: User) => [u.name, u.email];
    if (USE_MOCK) {
      const all = filterBySearch(
        [...mockState.users].sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        ),
        search,
        byNameOrEmail,
      );
      const start = (page - 1) * pageSize;
      return delay(
        normalizePaged<User>(
          {
            data: all.slice(start, start + pageSize),
            totalItems: all.length,
            page,
            pageSize,
          },
          page,
          pageSize,
        ),
      );
    }
    // O back-end devolve a lista inteira: a busca é aplicada a todos os usuários antes de paginar
    return apiRequest<unknown>(
      `/User/list?page=${page}&pageSize=${pageSize}`,
    ).then((res) =>
      normalizePaged<User>(
        Array.isArray(res) ? filterBySearch(res as User[], search, byNameOrEmail) : res,
        page,
        pageSize,
      ),
    );
  },
  /** Atualiza nome/e-mail. Sem `role`, o back-end mantém a função atual. */
  update(id: string, payload: UpdateUserRequest) {
    if (USE_MOCK) {
      const u = mockState.users.find((x) => x.id === id);
      if (!u) return Promise.reject(new Error("Usuário não encontrado"));
      if (payload.name) u.name = payload.name;
      if (payload.email) u.email = payload.email;
      if (payload.role !== undefined) u.role = payload.role;
      u.updatedAt = mockNow();
      return delay(u);
    }
    return apiRequest<User>(`/User/${id}`, { method: "PUT", body: payload });
  },
  remove(id: string) {
    if (USE_MOCK) {
      mockState.users = mockState.users.filter((x) => x.id !== id);
      return delay(undefined as void);
    }
    return apiRequest<void>(`/User/${id}`, { method: "DELETE" });
  },
  changePassword(id: string, payload: ChangePasswordRequest) {
    if (USE_MOCK) {
      // No mock só validamos minimamente.
      if (!payload.currentPassword || payload.newPassword.length < 6) {
        return Promise.reject(
          new Error("A nova senha deve ter ao menos 6 caracteres."),
        );
      }
      return delay(undefined as void);
    }
    return apiRequest<void>(`/User/change-password`, {
      method: "PUT",
      body: payload,
    });
  },
};
