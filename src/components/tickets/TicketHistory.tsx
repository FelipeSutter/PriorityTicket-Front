import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ticketService } from "@/lib/api/ticket.service";
import type { TicketStatusLog } from "@/lib/api/models";
import { formatDateTime } from "@/lib/utils/avatar";
import { TicketStatusLabel } from "./TicketStatusLabel";

interface Props {
  ticketId: string;
  /** Muda sempre que o chamado é alterado, para recarregar o histórico */
  refreshKey?: unknown;
}

/** Duração legível entre duas datas (ex.: "2 d 3 h", "45 min") */
function formatDuration(start: string, end: string | null): string {
  const ms = (end ? new Date(end) : new Date()).getTime() - new Date(start).getTime();
  const minutes = Math.max(0, Math.round(ms / 60000));
  if (minutes < 1) return "menos de 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  const days = Math.floor(hours / 24);
  return `${days} d${hours % 24 ? ` ${hours % 24} h` : ""}`;
}

/**
 * Histórico de status do chamado (tb_logs): cada mudança, quem a fez e quanto tempo o
 * chamado ficou naquele status. Mudanças sem usuário foram feitas pelo sistema.
 */
export function TicketHistory({ ticketId, refreshKey }: Props) {
  const [items, setItems] = useState<TicketStatusLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    ticketService
      .history(ticketId)
      .then((data) => !cancelled && setItems(data ?? []))
      .catch((err: Error) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [ticketId, refreshKey]);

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
                        ? `status atual há ${formatDuration(item.createdAt, null)}`
                        : `durou ${formatDuration(item.createdAt, item.endedAt)}`}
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
