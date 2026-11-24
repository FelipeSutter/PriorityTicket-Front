import { cn } from "@/lib/utils";
import { STATUS_LABELS, StatusEnum } from "@/lib/api/models";

const COLOR: Record<StatusEnum, string> = {
  [StatusEnum.PENDENTE_PRIORIZACAO]: "text-muted-foreground",
  [StatusEnum.ABERTO]: "text-feedback-open",
  [StatusEnum.EM_PROGRESSO]: "text-feedback-progress",
  [StatusEnum.RESOLVIDO]: "text-feedback-done",
  [StatusEnum.FECHADO]: "text-feedback-done",
  [StatusEnum.CANCELADO]: "text-feedback-danger",
  [StatusEnum.REPRIORIZADO]: "text-amber-600",
};

const PILL_BG: Record<StatusEnum, string> = {
  [StatusEnum.PENDENTE_PRIORIZACAO]: "bg-muted text-muted-foreground",
  [StatusEnum.ABERTO]: "bg-feedback-open/10 text-feedback-open",
  [StatusEnum.EM_PROGRESSO]: "bg-feedback-progress/10 text-feedback-progress",
  [StatusEnum.RESOLVIDO]: "bg-feedback-done/10 text-feedback-done",
  [StatusEnum.FECHADO]: "bg-feedback-done/10 text-feedback-done",
  [StatusEnum.CANCELADO]: "bg-feedback-danger/10 text-feedback-danger",
  [StatusEnum.REPRIORIZADO]: "bg-amber-500/10 text-amber-600",
};

interface Props {
  status: StatusEnum;
  variant?: "text" | "pill";
  className?: string;
}

export function TicketStatusLabel({ status, variant = "text", className }: Props) {
  if (variant === "pill") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
          PILL_BG[status],
          className,
        )}
      >
        <span className="size-1.5 rounded-full bg-current" />
        {STATUS_LABELS[status]}
      </span>
    );
  }
  return <span className={cn("text-sm", COLOR[status], className)}>{STATUS_LABELS[status]}</span>;
}