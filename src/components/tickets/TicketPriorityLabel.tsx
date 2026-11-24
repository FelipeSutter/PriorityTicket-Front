import { cn } from "@/lib/utils";
import { PRIORITY_LABELS, PriorityLevelEnum } from "@/lib/api/models";

const COLOR: Record<PriorityLevelEnum, string> = {
  [PriorityLevelEnum.NAO_PRIORIZADO]: "text-muted-foreground",
  [PriorityLevelEnum.CRITICA]: "text-feedback-danger",
  [PriorityLevelEnum.ALTA]: "text-orange-600",
  [PriorityLevelEnum.MEDIA]: "text-amber-600",
  [PriorityLevelEnum.BAIXA]: "text-feedback-done",
};

interface Props {
  level: PriorityLevelEnum;
  className?: string;
}

export function TicketPriorityLabel({ level, className }: Props) {
  return (
    <span className={cn("text-sm font-medium", COLOR[level], className)}>
      {PRIORITY_LABELS[level]}
    </span>
  );
}