import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PriorityLevelEnum, StatusEnum, type DashboardPeriod } from "@/lib/api/models";

/** Cores dos gráficos, alinhadas aos badges de status e prioridade (Tailwind 600) */
export const STATUS_COLOR: Record<StatusEnum, string> = {
  [StatusEnum.PENDENTE_PRIORIZACAO]: "#94a3b8",
  [StatusEnum.ABERTO]: "#0284c7",
  [StatusEnum.EM_PROGRESSO]: "#4f46e5",
  [StatusEnum.RESOLVIDO]: "#059669",
  [StatusEnum.FECHADO]: "#475569",
  [StatusEnum.CANCELADO]: "#dc2626",
  [StatusEnum.REPRIORIZADO]: "#d97706",
};

export const PRIORITY_COLOR: Record<PriorityLevelEnum, string> = {
  [PriorityLevelEnum.NAO_PRIORIZADO]: "#94a3b8",
  [PriorityLevelEnum.BAIXA]: "#059669",
  [PriorityLevelEnum.MEDIA]: "#ca8a04",
  [PriorityLevelEnum.ALTA]: "#ea580c",
  [PriorityLevelEnum.CRITICA]: "#dc2626",
};

const PERIODS: { value: string; label: string; days: DashboardPeriod }[] = [
  { value: "7", label: "Últimos 7 dias", days: 7 },
  { value: "30", label: "Últimos 30 dias", days: 30 },
  { value: "90", label: "Últimos 90 dias", days: 90 },
  { value: "365", label: "Últimos 12 meses", days: 365 },
  { value: "all", label: "Todo o período", days: null },
];

export function PeriodSelect({ value, onChange }: { value: DashboardPeriod; onChange: (v: DashboardPeriod) => void }) {
  return (
    <Select
      value={value === null ? "all" : String(value)}
      onValueChange={(v) => onChange(PERIODS.find((p) => p.value === v)?.days ?? null)}
    >
      <SelectTrigger className="w-full bg-background sm:w-48" aria-label="Período">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PERIODS.map((p) => (
          <SelectItem key={p.value} value={p.value}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Cabeçalho das páginas de dashboard: breadcrumb, título, descrição e filtro de período */
export function DashboardHeader({
  title,
  description,
  period,
  onPeriodChange,
}: {
  title: string;
  description: string;
  period: DashboardPeriod;
  onPeriodChange: (v: DashboardPeriod) => void;
}) {
  return (
    <>
      <p className="mb-2 text-sm text-muted-foreground">Dashboards / {title}</p>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-primary">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <PeriodSelect value={period} onChange={onPeriodChange} />
      </div>
    </>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  highlight,
}: {
  label: string;
  value: ReactNode;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${highlight ? "text-primary" : "text-foreground"}`}>{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}

export function SectionCard({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={`p-6 ${className ?? ""}`}>
      <h2 className="text-lg font-semibold text-primary">{title}</h2>
      {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
}

export interface BarItem {
  key: string | number;
  label: ReactNode;
  value: number;
  display: string;
  color: string;
}

/** Barras horizontais proporcionais ao maior valor */
export function BarList({ items, emptyText }: { items: BarItem[]; emptyText: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (items.length === 0 || max === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.key} className="grid grid-cols-[minmax(0,150px)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate">{item.label}</span>
          <div className="h-3.5 overflow-hidden rounded-md bg-muted" role="presentation">
            <div
              className="h-full rounded-md"
              style={{ width: `${Math.max(2, (item.value / max) * 100)}%`, backgroundColor: item.color }}
            />
          </div>
          <span className="min-w-[88px] text-right font-medium">{item.display}</span>
        </li>
      ))}
    </ul>
  );
}

/** Gráfico de rosca (conic-gradient) com o total no centro */
export function Donut({
  segments,
  total,
  centerLabel,
}: {
  segments: { key: string | number; value: number; color: string }[];
  total: number;
  centerLabel: string;
}) {
  let acc = 0;
  const stops = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const from = (acc / total) * 100;
      acc += s.value;
      return `${s.color} ${from}% ${(acc / total) * 100}%`;
    });
  return (
    <div
      className="grid size-40 shrink-0 place-items-center rounded-full"
      style={{ background: total ? `conic-gradient(${stops.join(", ")})` : "hsl(var(--muted))" }}
      role="img"
      aria-label={`${total} ${centerLabel}`}
    >
      <div className="grid size-24 place-items-center rounded-full bg-card text-center">
        <div>
          <p className="text-2xl font-bold">{total}</p>
          <p className="text-xs text-muted-foreground">{centerLabel}</p>
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
