import type { LucideIcon } from "lucide-react";
import { CircleCheck, CircleDot, CirclePlay, CircleX, Hourglass, Lock, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { STATUS_LABELS, StatusEnum } from "@/lib/api/models";

/**
 * Cor e ícone de cada status. Fechado e Resolvido têm aparências diferentes:
 * Resolvido = solução aplicada (verde); Fechado = chamado encerrado/arquivado (cinza com cadeado).
 */
const STATUS_STYLE: Record<StatusEnum, { icon: LucideIcon; className: string }> = {
  [StatusEnum.PENDENTE_PRIORIZACAO]: {
    icon: Hourglass,
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  [StatusEnum.ABERTO]: {
    icon: CircleDot,
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  [StatusEnum.EM_PROGRESSO]: {
    icon: CirclePlay,
    className: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  [StatusEnum.RESOLVIDO]: {
    icon: CircleCheck,
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  [StatusEnum.FECHADO]: {
    icon: Lock,
    className: "border-slate-300 bg-slate-200 text-slate-700",
  },
  [StatusEnum.CANCELADO]: {
    icon: CircleX,
    className: "border-red-200 bg-red-50 text-red-700",
  },
  [StatusEnum.REPRIORIZADO]: {
    icon: RefreshCw,
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
};

interface Props {
  status: StatusEnum;
  className?: string;
}

/** Badge (shadcn/ui) com ícone e cor do status do chamado */
export function TicketStatusLabel({ status, className }: Props) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE[StatusEnum.PENDENTE_PRIORIZACAO];
  const Icon = style.icon;
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 whitespace-nowrap px-2.5 py-1 font-medium", style.className, className)}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {STATUS_LABELS[status] ?? "—"}
    </Badge>
  );
}
