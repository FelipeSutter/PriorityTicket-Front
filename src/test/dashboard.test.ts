import { describe, expect, it } from "vitest";
import { buildComparison, buildOverview, explainDivergence, matrixLevel, normalizeName } from "@/lib/api/dashboard";
import { PriorityLevelEnum, StatusEnum, type Ticket, type TicketStatusLog } from "@/lib/api/models";
import { formatDuration } from "@/lib/utils/duration";

const NOW = new Date("2026-11-25T12:00:00Z").getTime();
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

function ticket(id: string, level: PriorityLevelEnum, status: StatusEnum, createdH: number, notes: [string, number][]): Ticket {
  return {
    id,
    name: `Chamado ${id}`,
    description: "",
    userId: "u",
    userName: "U",
    userEmail: "u@x",
    userUpdatedId: null,
    userUpdatedName: null,
    userUpdatedEmail: null,
    status,
    priorityLevel: level,
    priorityScore: 3,
    createdAt: hoursAgo(createdH),
    updatedAt: hoursAgo(createdH),
    variables: notes.map(([variableName, value], i) => ({
      id: `${id}-${i}`,
      ticketId: id,
      variableId: `v${i}`,
      variableName,
      value,
      weightApplied: 0.25,
      variableDeleted: false,
      createdAt: hoursAgo(createdH),
    })),
  };
}

const log = (ticketId: string, status: StatusEnum, startH: number, endH: number | null): TicketStatusLog => ({
  id: `${ticketId}-${status}-${startH}`,
  ticketId,
  status,
  userId: null,
  userName: null,
  createdAt: hoursAgo(startH),
  endedAt: endH === null ? null : hoursAgo(endH),
});

describe("matriz Impacto × Urgência", () => {
  it("classifica pela soma das duas notas", () => {
    expect(matrixLevel(5, 4)).toBe(PriorityLevelEnum.CRITICA); // 9
    expect(matrixLevel(4, 3)).toBe(PriorityLevelEnum.ALTA); // 7
    expect(matrixLevel(3, 2)).toBe(PriorityLevelEnum.MEDIA); // 5
    expect(matrixLevel(2, 2)).toBe(PriorityLevelEnum.BAIXA); // 4
  });

  it("encontra as variáveis sem diferenciar maiúsculas e acentos", () => {
    expect(normalizeName(" Urgência ")).toBe("urgencia");
    expect(normalizeName("IMPACTO")).toBe("impacto");
  });

  it("explica a divergência pelas outras variáveis", () => {
    expect(explainDivergence(true, [{ name: "Criticidade", value: 5 }, { name: "Solução alternativa", value: 4 }])).toBe(
      "Criticidade 5 e Solução alternativa 4 elevaram o score.",
    );
    expect(explainDivergence(false, [{ name: "Solução alternativa", value: 1 }, { name: "Criticidade", value: 3 }])).toBe(
      "Solução alternativa 1 reduziu o score.",
    );
  });

  it("monta a matriz de concordância e as divergências", () => {
    const tickets = [
      ticket("a", PriorityLevelEnum.CRITICA, StatusEnum.ABERTO, 2, [["Impacto", 5], ["Urgência", 5], ["Criticidade", 5]]),
      ticket("b", PriorityLevelEnum.ALTA, StatusEnum.ABERTO, 2, [["Impacto", 3], ["Urgência", 2], ["Criticidade", 5]]),
      ticket("c", PriorityLevelEnum.NAO_PRIORIZADO, StatusEnum.PENDENTE_PRIORIZACAO, 1, [["Impacto", 1], ["Urgência", 1]]),
    ];
    const r = buildComparison(tickets, ["Impacto", "Urgência", "Criticidade"], 30, NOW);
    expect(r.available).toBe(true);
    expect(r.comparedTickets).toBe(2);
    expect(r.agreementPercent).toBe(50);
    expect(r.weightedHigher).toBe(1);
    expect(r.matrix[PriorityLevelEnum.ALTA][PriorityLevelEnum.MEDIA]).toBe(1);
    expect(r.divergences[0].reason).toBe("Criticidade 5 elevou o score.");
  });

  it("fica indisponível sem as variáveis Impacto e Urgência", () => {
    expect(buildComparison([], ["Criticidade"], null, NOW).available).toBe(false);
  });
});

describe("dashboards gerais", () => {
  it("calcula volume, tempo em cada status e tempos por nível", () => {
    const tickets = [
      ticket("a", PriorityLevelEnum.CRITICA, StatusEnum.RESOLVIDO, 10, []),
      ticket("b", PriorityLevelEnum.BAIXA, StatusEnum.ABERTO, 5, []),
      ticket("velho", PriorityLevelEnum.BAIXA, StatusEnum.ABERTO, 24 * 60, []),
    ];
    const logs = [
      log("a", StatusEnum.PENDENTE_PRIORIZACAO, 10, 10),
      log("a", StatusEnum.ABERTO, 10, 8), // 2 h na fila
      log("a", StatusEnum.EM_PROGRESSO, 8, 4), // 1º atendimento em 2 h; 4 h em progresso
      log("a", StatusEnum.RESOLVIDO, 4, null), // resolvido em 6 h
      log("b", StatusEnum.ABERTO, 5, null),
    ];
    const o = buildOverview(tickets, logs, 30, NOW);
    expect(o.totalTickets).toBe(2); // "velho" está fora dos últimos 30 dias
    expect(o.activeTickets).toBe(1);
    expect(o.resolvedTickets).toBe(1);
    expect(o.averageResolutionSeconds).toBe(6 * 3600);
    expect(o.timeInStatus.map((t) => [t.status, t.averageSeconds / 3600])).toEqual([
      [StatusEnum.PENDENTE_PRIORIZACAO, 0],
      [StatusEnum.ABERTO, 2],
      [StatusEnum.EM_PROGRESSO, 4],
    ]);
    const critica = o.timeByPriorityLevel.find((t) => t.priorityLevel === PriorityLevelEnum.CRITICA)!;
    expect(critica.averageFirstResponseSeconds).toBe(2 * 3600);
    expect(critica.resolved).toBe(1);
    expect(buildOverview(tickets, logs, null, NOW).totalTickets).toBe(3);
  });

  it("formata durações", () => {
    expect(formatDuration(30)).toBe("menos de 1 min");
    expect(formatDuration(45 * 60)).toBe("45 min");
    expect(formatDuration(5 * 3600 + 40 * 60)).toBe("5 h 40 min");
    expect(formatDuration(52 * 3600)).toBe("2 d 4 h");
    expect(formatDuration(null)).toBe("—");
  });
});
