import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowUp, CircleDashed, Equal, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PRIORITY_LABELS, PriorityLevelEnum } from "@/lib/api/models";

/**
 * Cor e ícone de cada nível de prioridade, do mais suave (Baixo) ao mais forte (Crítico).
 * O nível Crítico usa fundo sólido para se destacar no ranking.
 */
const PRIORITY_STYLE: Record<PriorityLevelEnum, { icon: LucideIcon; className: string }> = {
  [PriorityLevelEnum.NAO_PRIORIZADO]: {
    icon: CircleDashed,
    className: "border-slate-200 bg-slate-100 text-slate-500",
  },
  [PriorityLevelEnum.BAIXA]: {
    icon: ArrowDown,
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  [PriorityLevelEnum.MEDIA]: {
    icon: Equal,
    className: "border-yellow-300 bg-yellow-50 text-yellow-800",
  },
  [PriorityLevelEnum.ALTA]: {
    icon: ArrowUp,
    className: "border-orange-300 bg-orange-50 text-orange-700",
  },
  [PriorityLevelEnum.CRITICA]: {
    icon: TriangleAlert,
    className: "border-red-600 bg-red-600 text-white",
  },
};

interface Props {
  level: PriorityLevelEnum;
  className?: string;
}

/** Badge (shadcn/ui) com ícone e cor do nível de prioridade */
export function TicketPriorityLabel({ level, className }: Props) {
  const style = PRIORITY_STYLE[level] ?? PRIORITY_STYLE[PriorityLevelEnum.NAO_PRIORIZADO];
  const Icon = style.icon;
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 whitespace-nowrap px-2.5 py-1 font-medium", style.className, className)}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {PRIORITY_LABELS[level] ?? "—"}
    </Badge>
  );
}
