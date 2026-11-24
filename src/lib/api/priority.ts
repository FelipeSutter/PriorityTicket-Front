import { PriorityLevelEnum } from "./models";

/**
 * Mesmas faixas do PrioritizationService do back-end:
 * >= 4.5 Crítica | >= 3.5 Alta | >= 2 Média | senão Baixa.
 */
export function priorityFromScore(score: number): PriorityLevelEnum {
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

/**
 * Score = Σ(valor × peso), limitado a [0, 5] e arredondado em 2 casas.
 */
export function calculateScore(items: { value: number; weight: number }[]): number {
  const total = items.reduce((sum, item) => sum + item.value * item.weight, 0);
  return +Math.min(5, Math.max(0, total)).toFixed(2);
}
