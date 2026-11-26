import {
  PriorityLevelEnum,
  StatusEnum,
  type DashboardOverview,
  type ModelComparison,
  type ModelDivergence,
  type Ticket,
  type TicketStatusLog,
} from "./models";

/**
 * Cálculos dos dashboards, iguais aos do back-end (DashboardService + DashboardQueries).
 * Usados pelo modo mock; mantenha os dois lados sincronizados.
 */

const ACTIVE = [
  StatusEnum.PENDENTE_PRIORIZACAO,
  StatusEnum.ABERTO,
  StatusEnum.EM_PROGRESSO,
  StatusEnum.REPRIORIZADO,
];
const RESOLVED = [StatusEnum.RESOLVIDO, StatusEnum.FECHADO];
/** Ordem do "tempo em cada status" (Fechado e Cancelado são finais e não têm duração) */
const TIMED = [
  StatusEnum.PENDENTE_PRIORIZACAO,
  StatusEnum.ABERTO,
  StatusEnum.EM_PROGRESSO,
  StatusEnum.REPRIORIZADO,
  StatusEnum.RESOLVIDO,
];
export const DASHBOARD_LEVELS = [
  PriorityLevelEnum.CRITICA,
  PriorityLevelEnum.ALTA,
  PriorityLevelEnum.MEDIA,
  PriorityLevelEnum.BAIXA,
];

const seconds = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 1000;
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

function inPeriod(tickets: Ticket[], days: number | null, now = Date.now()) {
  if (days === null) return tickets;
  const since = now - days * 86_400_000;
  return tickets.filter((t) => new Date(t.createdAt).getTime() >= since);
}

export function buildOverview(
  allTickets: Ticket[],
  logs: TicketStatusLog[],
  days: number | null,
  now = Date.now(),
): DashboardOverview {
  const tickets = inPeriod(allTickets, days, now);
  const ids = new Set(tickets.map((t) => t.id));
  const periodLogs = logs.filter((l) => ids.has(l.ticketId));
  const count = (pred: (t: Ticket) => boolean) => tickets.filter(pred).length;

  const timing = DASHBOARD_LEVELS.map((level) => {
    const ofLevel = tickets.filter((t) => t.priorityLevel === level);
    const firstResponse: number[] = [];
    const resolution: number[] = [];
    for (const t of ofLevel) {
      const own = periodLogs.filter((l) => l.ticketId === t.id);
      const firstInProgress = own
        .filter((l) => l.status === StatusEnum.EM_PROGRESSO)
        .map((l) => l.createdAt)
        .sort()[0];
      if (firstInProgress) firstResponse.push(seconds(t.createdAt, firstInProgress));
      if (RESOLVED.includes(t.status)) {
        const lastResolved = own.filter((l) => l.status === StatusEnum.RESOLVIDO).map((l) => l.createdAt).sort().pop();
        const firstClosed = own.filter((l) => l.status === StatusEnum.FECHADO).map((l) => l.createdAt).sort()[0];
        const end = lastResolved ?? firstClosed;
        if (end) resolution.push(seconds(t.createdAt, end));
      }
    }
    return {
      priorityLevel: level,
      tickets: ofLevel.length,
      averageFirstResponseSeconds: average(firstResponse),
      averageResolutionSeconds: average(resolution),
      resolved: resolution.length,
    };
  });

  const resolvedCount = timing.reduce((a, t) => a + t.resolved, 0);
  const resolvedSum = timing.reduce((a, t) => a + (t.averageResolutionSeconds ?? 0) * t.resolved, 0);

  return {
    days,
    totalTickets: tickets.length,
    activeTickets: count((t) => ACTIVE.includes(t.status)),
    resolvedTickets: count((t) => RESOLVED.includes(t.status)),
    averageResolutionSeconds: resolvedCount ? resolvedSum / resolvedCount : null,
    byStatus: (Object.values(StatusEnum).filter((v) => typeof v === "number") as StatusEnum[]).map((status) => ({
      status,
      total: count((t) => t.status === status),
    })),
    byPriorityLevel: [...DASHBOARD_LEVELS, PriorityLevelEnum.NAO_PRIORIZADO].map((priorityLevel) => ({
      priorityLevel,
      total: count((t) => t.priorityLevel === priorityLevel),
    })),
    timeInStatus: TIMED.flatMap((status) => {
      const durations = periodLogs
        .filter((l) => l.status === status && l.endedAt)
        .map((l) => seconds(l.createdAt, l.endedAt as string));
      return durations.length ? [{ status, averageSeconds: average(durations) as number, samples: durations.length }] : [];
    }),
    timeByPriorityLevel: timing,
  };
}

/** Matriz tradicional (ITIL): Impacto + Urgência ≥ 9 Crítico, ≥ 7 Alto, ≥ 5 Médio, senão Baixo */
export function matrixLevel(impact: number, urgency: number): PriorityLevelEnum {
  const sum = impact + urgency;
  if (sum >= 9) return PriorityLevelEnum.CRITICA;
  if (sum >= 7) return PriorityLevelEnum.ALTA;
  if (sum >= 5) return PriorityLevelEnum.MEDIA;
  return PriorityLevelEnum.BAIXA;
}

/** Compara nomes sem diferenciar maiúsculas e acentos ("Urgência" = "urgencia") */
export const normalizeName = (name: string) =>
  name.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Explica a divergência pelas variáveis que a matriz ignora (mesmo texto do back-end) */
export function explainDivergence(weightedHigher: boolean, others: { name: string; value: number }[]): string {
  const relevant = others
    .filter((o) => (weightedHigher ? o.value >= 4 : o.value <= 2))
    .map((o) => `${o.name} ${o.value}`);
  if (relevant.length === 0) {
    return weightedHigher
      ? "Os pesos das variáveis elevaram o score acima da faixa da matriz."
      : "Os pesos das variáveis reduziram o score abaixo da faixa da matriz.";
  }
  const list = relevant.length === 1 ? relevant[0] : `${relevant.slice(0, -1).join(", ")} e ${relevant[relevant.length - 1]}`;
  const verb = weightedHigher ? (relevant.length === 1 ? "elevou" : "elevaram") : relevant.length === 1 ? "reduziu" : "reduziram";
  return `${list} ${verb} o score.`;
}

export function buildComparison(
  allTickets: Ticket[],
  variableNames: string[],
  days: number | null,
  now = Date.now(),
): ModelComparison {
  const result: ModelComparison = {
    days,
    available: false,
    message: null,
    impactVariableName: variableNames.find((n) => normalizeName(n) === "impacto") ?? null,
    urgencyVariableName: variableNames.find((n) => normalizeName(n) === "urgencia") ?? null,
    comparedTickets: 0,
    agreementCount: 0,
    agreementPercent: 0,
    weightedHigher: 0,
    weightedLower: 0,
    matrix: [0, 1, 2, 3].map(() => [0, 0, 0, 0]),
    divergences: [],
  };
  if (!result.impactVariableName || !result.urgencyVariableName) {
    result.message =
      "Para comparar com a matriz tradicional, mantenha cadastradas as variáveis “Impacto” e “Urgência”.";
    return result;
  }
  result.available = true;

  const divergences: { gap: number; item: ModelDivergence }[] = [];
  for (const t of inPeriod(allTickets, days, now)) {
    if (t.priorityLevel < 0) continue;
    const notes = t.variables ?? [];
    const impact = notes.find((v) => normalizeName(v.variableName) === "impacto");
    const urgency = notes.find((v) => normalizeName(v.variableName) === "urgencia");
    if (!impact || !urgency) continue;

    const weighted = t.priorityLevel;
    const matrix = matrixLevel(impact.value, urgency.value);
    result.comparedTickets++;
    result.matrix[weighted][matrix]++;
    if (weighted === matrix) {
      result.agreementCount++;
      continue;
    }
    if (weighted > matrix) result.weightedHigher++;
    else result.weightedLower++;
    divergences.push({
      gap: Math.abs(weighted - matrix),
      item: {
        ticketId: t.id,
        ticketName: t.name,
        weightedLevel: weighted,
        weightedScore: Number(t.priorityScore),
        matrixLevel: matrix,
        impact: impact.value,
        urgency: urgency.value,
        reason: explainDivergence(
          weighted > matrix,
          notes.filter((v) => v !== impact && v !== urgency).map((v) => ({ name: v.variableName, value: v.value })),
        ),
      },
    });
  }
  result.agreementPercent = result.comparedTickets
    ? Math.round((1000 * result.agreementCount) / result.comparedTickets) / 10
    : 0;
  result.divergences = divergences
    .sort((a, b) => b.gap - a.gap || b.item.weightedLevel - a.item.weightedLevel || b.item.weightedScore - a.item.weightedScore)
    .map((d) => d.item);
  return result;
}
