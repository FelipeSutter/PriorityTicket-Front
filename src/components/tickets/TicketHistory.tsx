import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ticketService } from "@/lib/api/ticket.service";
import { queryKeys } from "@/lib/api/queries";
import { formatDateTime } from "@/lib/utils/avatar";
import { formatDuration } from "@/lib/utils/duration";
import { TicketStatusLabel } from "./TicketStatusLabel";

interface Props {
  ticketId: string;
}

/** Duração entre duas datas (fim nulo = até agora) */
const durationBetween = (start: string, end: string | null) =>
  formatDuration(((end ? new Date(end) : new Date()).getTime() - new Date(start).getTime()) / 1000);

/**
 * Histórico de status do chamado (tb_logs): cada mudança, quem a fez e quanto tempo o
 * chamado ficou naquele status. Mudanças sem usuário foram feitas pelo sistema.
 */
export function TicketHistory({ ticketId }: Props) {
  // Recarregado automaticamente quando o chamado muda (invalidação da chave "tickets")
  const query = useQuery({
    queryKey: queryKeys.ticketHistory(ticketId),
    queryFn: () => ticketService.history(ticketId),
  });
  const items = query.data ?? [];
  const loading = query.isPending;
  const error = query.error?.message ?? null;

  return (
    <Card className="mt-6 p-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-primary">
        <History className="size-5" aria-hidden="true" />
        Histórico de status
      </h3>

      {loading && (
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      )}

      {!loading && error && <p className="mt-4 text-sm text-destructive">{error}</p>}

      {!loading && !error && items.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">Nenhuma mudança de status registrada.</p>
      )}

      {!loading && !error && items.length > 0 && (
        <ol className="mt-5 space-y-0">
          {items.map((item, index) => {
            const current = item.endedAt === null;
            return (
              <li key={item.id} className="relative flex gap-4 pb-5 last:pb-0">
                {/* Linha do tempo */}
                {index < items.length - 1 && (
                  <span className="absolute left-[7px] top-5 h-full w-px bg-border" aria-hidden="true" />
                )}
                <span
                  className={`relative mt-1.5 size-[15px] shrink-0 rounded-full border-2 ${
                    current ? "border-primary bg-primary" : "border-border bg-background"
                  }`}
                  aria-hidden="true"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <TicketStatusLabel status={item.status} />
                    <span className="text-sm text-muted-foreground">
                      por{" "}
                      <span className="font-medium text-foreground">
                        {item.userName ?? (item.userId ? "usuário excluído" : "Sistema")}
                      </span>
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground sm:text-right">
                    <span>{formatDateTime(item.createdAt)}</span>
                    <span className="mx-1.5">·</span>
                    <span className={current ? "font-medium text-primary" : undefined}>
                      {current
                        ? `status atual há ${durationBetween(item.createdAt, null)}`
                        : `durou ${durationBetween(item.createdAt, item.endedAt)}`}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
