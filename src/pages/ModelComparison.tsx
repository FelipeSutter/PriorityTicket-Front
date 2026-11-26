import { useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { dashboardService } from "@/lib/api/dashboard.service";
import { DASHBOARD_LEVELS } from "@/lib/api/dashboard";
import { queryKeys } from "@/lib/api/queries";
import { PRIORITY_LABELS, type DashboardPeriod, type PriorityLevelEnum } from "@/lib/api/models";
import { TicketPriorityLabel } from "@/components/tickets/TicketPriorityLabel";
import { DashboardHeader, DashboardSkeleton, KpiCard, SectionCard } from "@/components/dashboard/DashboardParts";

const VISIBLE_DIVERGENCES = 5;

/** Comparação do modelo ponderado com a matriz tradicional Impacto × Urgência */
export default function ModelComparison() {
  const [period, setPeriod] = useState<DashboardPeriod>(30);
  const [showAll, setShowAll] = useState(false);
  const query = useQuery({
    queryKey: queryKeys.modelComparison(period),
    queryFn: () => dashboardService.modelComparison(period),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const divergences = data ? (showAll ? data.divergences : data.divergences.slice(0, VISIBLE_DIVERGENCES)) : [];
  const maxCell = data ? Math.max(1, ...data.matrix.flat()) : 1;

  return (
    <div className="mx-auto max-w-7xl">
      <DashboardHeader
        title="Comparação de modelos"
        description="Modelo ponderado (todas as variáveis) × matriz tradicional Impacto × Urgência"
        period={period}
        onPeriodChange={setPeriod}
      />

      {query.isPending && <DashboardSkeleton />}
      {query.error && (
        <Card className="px-6 py-12 text-center text-sm text-destructive">{query.error.message}</Card>
      )}

      {data && !data.available && (
        <Card className="px-6 py-12 text-center text-sm text-muted-foreground">{data.message}</Card>
      )}

      {data?.available && (
        <div className={`space-y-4 transition-opacity ${query.isFetching ? "opacity-70" : ""}`}>
          <div className="grid gap-4 sm:grid-cols-3">
            <KpiCard
              label="Concordância"
              value={`${data.agreementPercent.toLocaleString("pt-BR")}%`}
              hint={`${data.agreementCount} de ${data.comparedTickets} chamados com o mesmo nível`}
              highlight
            />
            <KpiCard label="Ponderado priorizou mais" value={data.weightedHigher} hint="Nível acima do da matriz" />
            <KpiCard label="Ponderado priorizou menos" value={data.weightedLower} hint="Nível abaixo do da matriz" />
          </div>

          <SectionCard
            title="Matriz de concordância"
            description="Linha = nível pelo modelo ponderado; coluna = nível pela matriz. A diagonal é onde os dois concordam."
          >
            {data.comparedTickets === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nenhum chamado priorizado no período.</p>
            ) : (
              <div className="grid gap-10 xl:grid-cols-[auto_1fr]">
                <div className="overflow-x-auto">
                  <div className="grid w-max grid-cols-[96px_repeat(4,76px)] items-center gap-1.5 text-xs">
                    <span />
                    <span className="col-span-4 text-center text-muted-foreground">
                      Matriz {data.impactVariableName} × {data.urgencyVariableName} →
                    </span>
                    <span />
                    {DASHBOARD_LEVELS.map((m) => (
                      <span key={m} className="text-center font-medium text-muted-foreground">
                        {PRIORITY_LABELS[m]}
                      </span>
                    ))}
                    {DASHBOARD_LEVELS.map((w) => (
                      <Row key={w} weighted={w} values={DASHBOARD_LEVELS.map((m) => data.matrix[w][m])} max={maxCell} />
                    ))}
                    <span className="col-span-5 mt-1 text-muted-foreground">↑ Linhas: modelo ponderado</span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold">Divergências</h3>
                  {data.divergences.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">Os dois modelos concordam em todos os chamados.</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {divergences.map((d) => (
                        <li key={d.ticketId} className="py-3">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <Link to={`/chamados/${d.ticketId}`} className="mr-1 font-medium hover:text-primary hover:underline">
                              {d.ticketName}
                            </Link>
                            <span className="text-xs text-muted-foreground">Ponderado</span>
                            <TicketPriorityLabel level={d.weightedLevel} />
                            <span className="text-xs text-muted-foreground">Matriz</span>
                            <TicketPriorityLabel level={d.matrixLevel} />
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Score {Number(d.weightedScore).toFixed(2)} · {data.impactVariableName} {d.impact} +{" "}
                            {data.urgencyVariableName} {d.urgency} = {d.impact + d.urgency}. {d.reason}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                  {data.divergences.length > VISIBLE_DIVERGENCES && (
                    <Button variant="link" className="mt-1 px-0" onClick={() => setShowAll((v) => !v)}>
                      {showAll ? "Mostrar menos" : `Ver todas as divergências (${data.divergences.length})`}
                    </Button>
                  )}
                </div>
              </div>
            )}
            <p className="mt-6 rounded-md bg-primary/5 px-4 py-3 text-xs text-muted-foreground">
              Matriz tradicional (ITIL): <b>{data.impactVariableName} + {data.urgencyVariableName}</b> ≥ 9 Crítico ·
              ≥ 7 Alto · ≥ 5 Médio · senão Baixo. O modelo ponderado usa todas as variáveis com os pesos cadastrados:
              Σ(nota × peso).
            </p>
          </SectionCard>
        </div>
      )}
    </div>
  );
}

/** Uma linha da matriz: nível ponderado + 4 células (diagonal em azul, divergências em laranja) */
function Row({ weighted, values, max }: { weighted: PriorityLevelEnum; values: number[]; max: number }) {
  return (
    <>
      <span className="pr-1 text-right font-medium text-muted-foreground">{PRIORITY_LABELS[weighted]}</span>
      {values.map((v, i) => {
        const diagonal = DASHBOARD_LEVELS[i] === weighted;
        const strength = v / max;
        const background =
          v === 0
            ? "hsl(var(--muted))"
            : diagonal
              ? `rgba(47, 24, 176, ${0.25 + 0.75 * strength})`
              : `rgba(234, 88, 12, ${0.2 + 0.6 * strength})`;
        const color = v === 0 ? "hsl(var(--muted-foreground))" : diagonal && strength > 0.45 ? "#fff" : "hsl(var(--foreground))";
        return (
          <span
            key={i}
            className="grid h-12 place-items-center rounded-md text-base font-bold"
            style={{ background, color }}
            title={`${v} chamado(s)`}
          >
            {v}
          </span>
        );
      })}
    </>
  );
}
