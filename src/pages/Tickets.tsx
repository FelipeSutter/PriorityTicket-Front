import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { ticketService } from "@/lib/api/ticket.service";
import { userService } from "@/lib/api/user.service";
import {
  PRIORITY_LABELS,
  PriorityLevelEnum,
  RoleEnum,
  STATUS_LABELS,
  StatusEnum,
  type Ticket,
  type User,
} from "@/lib/api/models";
import { TicketStatusLabel } from "@/components/tickets/TicketStatusLabel";
import { TicketPriorityLabel } from "@/components/tickets/TicketPriorityLabel";
import { formatDateTime } from "@/lib/utils/avatar";
import { ApiError } from "@/lib/api/http";

const PAGE_SIZE = 10;

export default function Tickets() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPreviousPage, setHasPreviousPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const userCache = useRef<Map<string, User>>(new Map());
  const [, setUserLookupTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const loader =
      user?.role === RoleEnum.Admin || user?.role === RoleEnum.Manager
        ? ticketService.listAll({ page, pageSize: PAGE_SIZE })
        : ticketService.listMine({ page, pageSize: PAGE_SIZE });
    loader
      .then((data) => {
        if (cancelled) return;
        const items = data?.data ?? [];
        setTickets(items);
        setTotal(data?.totalItems ?? 0);
        setTotalPages(data?.totalPages ?? 1);
        setHasNextPage(!!data?.hasNextPage);
        setHasPreviousPage(!!data?.hasPreviousPage);
        // Enriquecer com nome do criador / analista responsável quando o back não envia
        const idsToFetch = new Set<string>();
        for (const t of items) {
          if (!t.userName && t.userId && !userCache.current.has(t.userId)) {
            idsToFetch.add(t.userId);
          }
          if (
            !t.userUpdatedName &&
            t.userUpdatedId &&
            !userCache.current.has(t.userUpdatedId)
          ) {
            idsToFetch.add(t.userUpdatedId);
          }
        }
        if (idsToFetch.size > 0) {
          Promise.all(
            Array.from(idsToFetch).map((id) =>
              userService.get(id).then(
                (u) => userCache.current.set(id, u),
                () => undefined,
              ),
            ),
          ).then(() => {
            if (!cancelled) setUserLookupTick((n) => n + 1);
          });
        }
      })
      .catch((err: ApiError) => {
        if (cancelled) return;
        setError(err.message);
        toast({
          title: "Não foi possível carregar os chamados",
          description: err.message,
          variant: "destructive",
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, toast, page]);

  // Reset de página quando filtros mudam
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, priorityFilter]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tickets
      .filter((t) => {
        if (statusFilter !== "all" && String(t.status) !== statusFilter) return false;
        if (priorityFilter !== "all" && String(t.priorityLevel) !== priorityFilter) return false;
        if (!term) return true;
        return (
          t.name.toLowerCase().includes(term) ||
          t.description?.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => b.priorityScore - a.priorityScore);
  }, [tickets, search, statusFilter, priorityFilter]);

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header com filtros */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-3xl font-bold text-primary">Meus chamados</h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chamados"
              className="w-full bg-background pl-9 sm:w-56"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-44 bg-background">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-full sm:w-52 bg-background">
              <SelectValue placeholder="Nível de priorização" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as prioridades</SelectItem>
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        {/* Cabeçalho da tabela */}
        <div className="hidden grid-cols-[140px_1fr_1.4fr_140px_140px_140px_100px] gap-4 border-b border-border px-6 py-4 text-xs font-medium uppercase tracking-wide text-muted-foreground lg:grid">
          <div>Atualizado em</div>
          <div>Analista responsável</div>
          <div>Título</div>
          <div>Status</div>
          <div>Nível de prioridade</div>
          <div>Score de prioridade</div>
          <div className="text-right" />
        </div>

        {loading && (
          <div className="divide-y divide-border">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="px-6 py-5">
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="px-6 py-16 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              Verifique se a API .NET está rodando em <code>https://localhost:7263</code> e
              se o CORS permite este domínio.
            </p>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-medium text-foreground">Nenhum chamado encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Quando houver chamados, eles aparecerão ranqueados por prioridade.
            </p>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="divide-y divide-border">
            {filtered.map((t) => (
              <div
                key={t.id}
                className="grid grid-cols-2 gap-3 px-6 py-5 transition hover:bg-muted/40 lg:grid-cols-[140px_1fr_1.4fr_140px_140px_140px_100px] lg:items-center lg:gap-4"
              >
                <div className="text-sm text-muted-foreground">{formatDateTime(t.updatedAt)}</div>
                <div className="text-sm text-foreground">
                  {t.userUpdatedName ??
                    (t.userUpdatedId ? userCache.current.get(t.userUpdatedId)?.name : undefined) ??
                    t.userName ??
                    (t.userId ? userCache.current.get(t.userId)?.name : undefined) ??
                    "—"}
                </div>
                <div className="col-span-2 text-sm font-medium text-foreground lg:col-span-1">
                  {t.name}
                </div>
                <div>
                  <TicketStatusLabel status={t.status as StatusEnum} />
                </div>
                <div>
                  <TicketPriorityLabel level={t.priorityLevel as PriorityLevelEnum} />
                </div>
                <div className="text-sm font-medium text-foreground">
                  {t.priorityScore.toFixed(2)}
                </div>
                <div className="text-right">
                  <Link
                    to={`/chamados/${t.id}`}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Detalhes
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {!loading && !error && total > 0 && (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            Exibindo <span className="font-medium text-foreground">{rangeStart}</span>–
            <span className="font-medium text-foreground">{rangeEnd}</span> de{" "}
            <span className="font-medium text-foreground">{total}</span> chamados
          </p>
          <div className="flex items-center gap-2 sm:ml-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!hasPreviousPage || loading}
              aria-label="Página anterior"
            >
              <ChevronLeft className="size-4" />
              Anterior
            </Button>
            <span className="text-sm text-muted-foreground">
              Página <span className="font-medium text-foreground">{page}</span> de{" "}
              <span className="font-medium text-foreground">{totalPages}</span>
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={!hasNextPage || loading}
              aria-label="Próxima página"
            >
              Próxima
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}