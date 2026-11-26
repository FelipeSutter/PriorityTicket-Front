import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { dashboardService } from "@/lib/api/dashboard.service";
import { queryKeys } from "@/lib/api/queries";
import { PRIORITY_LABELS, STATUS_LABELS, StatusEnum, type DashboardPeriod } from "@/lib/api/models";
import { formatDuration } from "@/lib/utils/duration";
import { TicketPriorityLabel } from "@/components/tickets/TicketPriorityLabel";
import {
  BarList,
  DashboardHeader,
  DashboardSkeleton,
  Donut,
  KpiCard,
  PRIORITY_COLOR,
  SectionCard,
  STATUS_COLOR,
} from "@/components/dashboard/DashboardParts";

/** Rótulos do "tempo em cada status" */
const TIME_LABELS: Partial<Record<StatusEnum, string>> = {
  [StatusEnum.ABERTO]: "Aberto (na fila)",
  [StatusEnum.RESOLVIDO]: "Resolvido (até fechar)",
};

/** Ordem de exibição do volume por status */
const STATUS_ORDER = [
  StatusEnum.PENDENTE_PRIORIZACAO,
  StatusEnum.ABERTO,
  StatusEnum.EM_PROGRESSO,
  StatusEnum.REPRIORIZADO,
  StatusEnum.RESOLVIDO,
  StatusEnum.FECHADO,
  StatusEnum.CANCELADO,
];

/** Dashboards gerais: volume por status e nível, tempo em cada status e tempos por nível */
export default function DashboardOverview() {
  const [period, setPeriod] = useState<DashboardPeriod>(30);
  const query = useQuery({
    queryKey: queryKeys.dashboardOverview(period),
    queryFn: () => dashboardService.overview(period),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  const byStatus = STATUS_ORDER.map((s) => data?.byStatus.find((x) => x.status === s))
    // "Pendente priorização" só aparece quando há chamados nele (a API prioriza em segundos)
    .filter((x) => x && (x.total > 0 || x.status !== StatusEnum.PENDENTE_PRIORIZACAO));
  const levels = (data?.byPriorityLevel ?? []).filter((l) => l.total > 0);

  return (
    <div className="mx-auto max-w-7xl">
      <DashboardHeader
        title="Dashboards gerais"
        description="Volume de chamados e tempo de atendimento, a partir do histórico de status"
        period={period}
        onPeriodChange={setPeriod}
      />

      {query.isPending && <DashboardSkeleton />}
      {query.error && (
        <Card className="px-6 py-12 text-center text-sm text-destructive">{query.error.message}</Card>
      )}

      {data && (
        <div className={`space-y-4 transition-opacity ${query.isFetching ? "opacity-70" : ""}`}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Chamados ativos" value={data.activeTickets} hint="Pendente, Aberto, Em progresso e Repriorizado" />
            <KpiCard label="Abertos no período" value={data.totalTickets} hint="Chamados criados no período" />
            <KpiCard label="Resolvidos no período" value={data.resolvedTickets} hint="Resolvidos ou fechados" />
            <KpiCard
              label="Tempo médio de resolução"
              value={formatDuration(data.averageResolutionSeconds)}
              hint="Da abertura até Resolvido"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Volume por status">
              <BarList
                emptyText="Nenhum chamado no período."
                items={byStatus.map((s) => ({
                  key: s!.status,
                  label: STATUS_LABELS[s!.status],
                  value: s!.total,
                  display: `${s!.total} ${s!.total === 1 ? "chamado" : "chamados"}`,
                  color: STATUS_COLOR[s!.status],
                }))}
              />
            </SectionCard>

            <SectionCard title="Volume por nível de prioridade">
              {data.totalTickets === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Nenhum chamado no período.</p>
              ) : (
                <div className="flex flex-col items-center gap-8 sm:flex-row">
                  <Donut
                    total={data.totalTickets}
                    centerLabel={data.totalTickets === 1 ? "chamado" : "chamados"}
                    segments={levels.map((l) => ({ key: l.priorityLevel, value: l.total, color: PRIORITY_COLOR[l.priorityLevel] }))}
                  />
                  <ul className="space-y-3 text-sm">
                    {levels.map((l) => (
                      <li key={l.priorityLevel} className="grid grid-cols-[12px_120px_auto] items-center gap-3">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: PRIORITY_COLOR[l.priorityLevel] }} />
                        <span>{PRIORITY_LABELS[l.priorityLevel]}</span>
                        <span className="font-medium">
                          {l.total} · {Math.round((l.total * 100) / data.totalTickets)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </SectionCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard
              title="Tempo médio em cada status"
              description="Quanto tempo, em média, o chamado fica em cada status antes de mudar"
            >
              <BarList
                emptyText="Ainda não há mudanças de status no período."
                items={data.timeInStatus.map((t) => ({
                  key: t.status,
                  label: TIME_LABELS[t.status] ?? STATUS_LABELS[t.status],
                  value: t.averageSeconds,
                  display: formatDuration(t.averageSeconds),
                  color: STATUS_COLOR[t.status],
                }))}
              />
            </SectionCard>

            <SectionCard
              title="Tempo médio por nível de prioridade"
              description="Da abertura até o 1º atendimento (Em progresso) e até a resolução"
            >
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 text-left font-normal">Nível</th>
                    <th className="py-2 text-right font-normal">1º atendimento</th>
                    <th className="py-2 text-right font-normal">Resolução</th>
                    <th className="py-2 text-right font-normal">Chamados</th>
                  </tr>
                </thead>
                <tbody>
                  {data.timeByPriorityLevel.map((t) => (
                    <tr key={t.priorityLevel} className="border-b border-border last:border-0">
                      <td className="py-3">
                        <TicketPriorityLabel level={t.priorityLevel} />
                      </td>
                      <td className="py-3 text-right">{formatDuration(t.averageFirstResponseSeconds)}</td>
                      <td className="py-3 text-right font-semibold">{formatDuration(t.averageResolutionSeconds)}</td>
                      <td className="py-3 text-right">{t.tickets}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-muted-foreground">
                “—” = nenhum chamado do nível chegou a essa etapa no período. A resolução considera os chamados
                resolvidos ou fechados.
              </p>
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}
