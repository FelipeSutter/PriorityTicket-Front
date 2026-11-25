import { useEffect, useState } from "react";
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
import {
  PriorityLevelEnum,
  RoleEnum,
  STATUS_LABELS,
  StatusEnum,
  type Ticket,
  type TicketListFilters,
} from "@/lib/api/models";
import { API_BASE_URL } from "@/lib/api/config";
import { TicketStatusLabel } from "@/components/tickets/TicketStatusLabel";
import { TicketPriorityLabel } from "@/components/tickets/TicketPriorityLabel";
import { formatDateTime } from "@/lib/utils/avatar";
import { ApiError } from "@/lib/api/http";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 400;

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
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  const isStaff = user?.role === RoleEnum.Admin || user?.role === RoleEnum.Manager;

  // Evita uma requisição por tecla digitada
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Filtros mudaram: volta para a primeira página
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, priorityFilter]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    // Os filtros são aplicados no back-end, antes da paginação, e a ordem já vem
    // no ranking de prioridade (ativos primeiro, depois nível, score e data).
    const filters: TicketListFilters = {
      status: statusFilter === "all" ? undefined : (Number(statusFilter) as StatusEnum),
      priorityLevel: priorityFilter === "all" ? undefined : (Number(priorityFilter) as PriorityLevelEnum),
      search: debouncedSearch || undefined,
    };
    const params = { page, pageSize: PAGE_SIZE, ...filters };
    const loader = isStaff ? ticketService.listAll(params) : ticketService.listMine(params);

    loader
      .then((data) => {
        if (cancelled) return;
        setTickets(data?.data ?? []);
        setTotal(data?.totalItems ?? 0);
        setTotalPages(data?.totalPages || 1);
        setHasNextPage(!!data?.hasNextPage);
        setHasPreviousPage(!!data?.hasPreviousPage);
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
  }, [isStaff, toast, page, debouncedSearch, statusFilter, priorityFilter]);

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);
  const hasFilters = !!debouncedSearch || statusFilter !== "all" || priorityFilter !== "all";

  return (
    <div className="mx-auto max-w-7xl">
      {/* Header com filtros */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-3xl font-bold text-primary">{isStaff ? "Chamados" : "Meus chamados"}</h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar título ou descrição"
              className="w-full bg-background pl-9 sm:w-56"
              maxLength={200}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-56 bg-background" aria-label="Filtrar por status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              {Object.keys(STATUS_LABELS).map((value) => (
                <SelectItem key={value} value={value}>
                  <TicketStatusLabel status={Number(value) as StatusEnum} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-full sm:w-52 bg-background" aria-label="Filtrar por nível de prioridade">
              <SelectValue placeholder="Nível de priorização" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as prioridades</SelectItem>
              {/* Do mais crítico para o não priorizado */}
              {[
                PriorityLevelEnum.CRITICA,
                PriorityLevelEnum.ALTA,
                PriorityLevelEnum.MEDIA,
                PriorityLevelEnum.BAIXA,
                PriorityLevelEnum.NAO_PRIORIZADO,
              ].map((level) => (
                <SelectItem key={level} value={String(level)}>
                  <TicketPriorityLabel level={level} />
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
              Verifique se a API .NET está rodando em <code>{API_BASE_URL}</code> e se o CORS
              permite este domínio.
            </p>
          </div>
        )}

        {!loading && !error && tickets.length === 0 && (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-medium text-foreground">Nenhum chamado encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasFilters
                ? "Nenhum chamado corresponde aos filtros selecionados."
                : "Quando houver chamados, eles aparecerão ranqueados por prioridade."}
            </p>
          </div>
        )}

        {!loading && !error && tickets.length > 0 && (
          <div className="divide-y divide-border">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="grid grid-cols-2 gap-3 px-6 py-5 transition hover:bg-muted/40 lg:grid-cols-[140px_1fr_1.4fr_140px_140px_140px_100px] lg:items-center lg:gap-4"
              >
                <div className="text-sm text-muted-foreground">
                  {formatDateTime(t.updatedAt ?? t.createdAt)}
                </div>
                <div className="text-sm text-foreground">
                  {t.userUpdatedName ?? (
                    <span className="text-muted-foreground">Sem analista</span>
                  )}
                </div>
                <div className="col-span-2 text-sm font-medium text-foreground lg:col-span-1">
                  {t.name}
                  {isStaff && t.userName && (
                    <span className="block text-xs font-normal text-muted-foreground">
                      Aberto por {t.userName}
                    </span>
                  )}
                </div>
                <div>
                  <TicketStatusLabel status={t.status as StatusEnum} />
                </div>
                <div>
                  <TicketPriorityLabel level={t.priorityLevel as PriorityLevelEnum} />
                </div>
                <div className="text-sm font-medium text-foreground">
                  {t.priorityLevel === PriorityLevelEnum.NAO_PRIORIZADO
                    ? "—"
                    : Number(t.priorityScore).toFixed(2)}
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
