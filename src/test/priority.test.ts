import { describe, expect, it } from "vitest";
import { calculateScore, priorityFromScore } from "@/lib/api/priority";
import { normalizePaged } from "@/lib/api/http";
import { PriorityLevelEnum, StatusEnum, type Ticket } from "@/lib/api/models";
import { rankTickets } from "@/lib/api/mock/db";

describe("calculateScore (mesma fórmula do back-end)", () => {
  it("soma valor × peso com os pesos do TCC", () => {
    // 5×0.35 + 4×0.30 + 3×0.20 + 1×0.15 = 3.70
    expect(
      calculateScore([
        { value: 5, weight: 0.35 },
        { value: 4, weight: 0.3 },
        { value: 3, weight: 0.2 },
        { value: 1, weight: 0.15 },
      ]),
    ).toBe(3.7);
  });

  it("limita o score a 5", () => {
    expect(calculateScore([{ value: 5, weight: 2 }])).toBe(5);
  });
});

describe("priorityFromScore", () => {
  it.each([
    [0, PriorityLevelEnum.BAIXA],
    [1.99, PriorityLevelEnum.BAIXA],
    [2, PriorityLevelEnum.MEDIA],
    [3.49, PriorityLevelEnum.MEDIA],
    [3.5, PriorityLevelEnum.ALTA],
    [4.49, PriorityLevelEnum.ALTA],
    [4.5, PriorityLevelEnum.CRITICA],
    [5, PriorityLevelEnum.CRITICA],
    [-1, PriorityLevelEnum.NAO_PRIORIZADO],
  ])("score %s → nível %s", (score, level) => {
    expect(priorityFromScore(score)).toBe(level);
  });
});

describe("normalizePaged", () => {
  it("pagina no cliente quando a API devolve um array", () => {
    const items = Array.from({ length: 25 }, (_, i) => i);
    const page2 = normalizePaged<number>(items, 2, 10);
    expect(page2.data).toEqual(items.slice(10, 20));
    expect(page2.totalPages).toBe(3);
    expect(page2.hasNextPage).toBe(true);
    expect(page2.hasPreviousPage).toBe(true);
  });

  it("aceita o envelope paginado da API", () => {
    const res = normalizePaged<number>(
      { data: [1], page: 1, pageSize: 10, totalItems: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
      1,
      10,
    );
    expect(res.data).toEqual([1]);
    expect(res.totalItems).toBe(1);
  });
});

describe("rankTickets (mesma ordenação do back-end)", () => {
  const base = { name: "", description: "", userId: "u", createdAt: "2026-01-01T00:00:00Z", updatedAt: null };
  const t = (id: string, status: StatusEnum, level: PriorityLevelEnum, score: number, createdAt = base.createdAt): Ticket =>
    ({ ...base, id, status, priorityLevel: level, priorityScore: score, createdAt }) as Ticket;

  it("ativos primeiro, depois nível, score e o mais antigo", () => {
    const ranked = rankTickets([
      t("fechado-critico", StatusEnum.FECHADO, PriorityLevelEnum.CRITICA, 5),
      t("baixa", StatusEnum.ABERTO, PriorityLevelEnum.BAIXA, 1),
      t("alta-novo", StatusEnum.ABERTO, PriorityLevelEnum.ALTA, 4, "2026-01-02T00:00:00Z"),
      t("alta-antigo", StatusEnum.ABERTO, PriorityLevelEnum.ALTA, 4, "2026-01-01T00:00:00Z"),
      t("pendente", StatusEnum.PENDENTE_PRIORIZACAO, PriorityLevelEnum.NAO_PRIORIZADO, 0),
    ]);
    expect(ranked.map((x) => x.id)).toEqual(["alta-antigo", "alta-novo", "baixa", "pendente", "fechado-critico"]);
  });
});
