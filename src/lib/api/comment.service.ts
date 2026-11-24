import { apiRequest } from "./http";
import { USE_MOCK } from "./config";
import { delay, genId, mockNow, mockState } from "./mock/db";
import type { Comment } from "./models";

export interface CreateCommentPayload {
  content: string;
  ticketId: string;
}

export const commentService = {
  create(payload: CreateCommentPayload) {
    if (USE_MOCK) {
      const u = mockState.users.find((x) => x.id === mockState.currentUserId) ?? mockState.users[0];
      const c: Comment = {
        id: genId("c"),
        content: payload.content,
        ticketId: payload.ticketId,
        userId: u.id,
        userName: u.name,
        createdAt: mockNow(),
        updatedAt: mockNow(),
      };
      mockState.comments.push(c);
      return delay(c);
    }
    return apiRequest<Comment>("/Comment", { method: "POST", body: payload });
  },
  listByTicket(ticketId: string) {
    if (USE_MOCK) {
      return delay(mockState.comments.filter((c) => c.ticketId === ticketId));
    }
    return apiRequest<Comment[]>(`/Comment/ticket/${ticketId}`);
  },
  update(id: string, content: string) {
    if (USE_MOCK) {
      const c = mockState.comments.find((x) => x.id === id);
      if (!c) return Promise.reject(new Error("Comentário não encontrado"));
      c.content = content;
      c.updatedAt = mockNow();
      return delay(c);
    }
    return apiRequest<Comment>(`/Comment/${id}`, { method: "PUT", body: { content } });
  },
  remove(id: string) {
    if (USE_MOCK) {
      mockState.comments = mockState.comments.filter((x) => x.id !== id);
      return delay(undefined as void);
    }
    return apiRequest<void>(`/Comment/${id}`, { method: "DELETE" });
  },
};