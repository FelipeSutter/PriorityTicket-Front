import { apiRequest } from "./http";
import { USE_MOCK } from "./config";
import { delay, genId, mockNow, mockState } from "./mock/db";
import { RoleEnum, type LoginRequest, type LoginResponse } from "./models";

function roleFromEmail(email: string): { role: RoleEnum; name: string } {
  const e = email.toLowerCase().trim();
  if (e === "admin@admin.com") return { role: RoleEnum.Admin, name: "Administrador" };
  if (e === "analista@analista.com") return { role: RoleEnum.Manager, name: "Analista" };
  return { role: RoleEnum.User, name: "Usuário comum" };
}

export const authService = {
  login(payload: LoginRequest) {
    if (USE_MOCK) {
      const email = payload.email.toLowerCase().trim();
      // Procura usuário existente; se não houver, cria automaticamente baseado no e-mail.
      let u = mockState.users.find((x) => x.email.toLowerCase() === email);
      if (!u) {
        const { role, name } = roleFromEmail(email);
        u = {
          id: genId("u"),
          name,
          email,
          role,
          createdAt: mockNow(),
          updatedAt: mockNow(),
        };
        mockState.users.push(u);
      } else {
        // Garante role correta se for um dos e-mails reservados.
        const { role } = roleFromEmail(email);
        if (["admin@admin.com", "analista@analista.com"].includes(email)) {
          u.role = role;
        }
      }
      mockState.currentUserId = u.id;
      const res: LoginResponse = {
        userId: u.id,
        name: u.name,
        email: u.email,
        role: u.role as RoleEnum,
        token: "mock-token-" + u.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      };
      return delay(res);
    }
    return apiRequest<LoginResponse>("/Authorization/login", {
      method: "POST",
      body: payload,
    });
  },
};