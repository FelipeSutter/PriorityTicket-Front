import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { variableService } from "@/lib/api/variable.service";
import { RoleEnum, type Variable } from "@/lib/api/models";
import { formatDateTime } from "@/lib/utils/avatar";
import { invalidateTickets, queryKeys } from "@/lib/api/queries";
import { VariableFormDialog } from "@/components/variables/VariableFormDialog";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

export default function AdminVariables() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Variable | null>(null);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.variablesPage(page, PAGE_SIZE, debouncedSearch),
    queryFn: () => variableService.listPaged({ page, pageSize: PAGE_SIZE, search: debouncedSearch }),
    placeholderData: keepPreviousData,
  });
  const variables = useMemo(() => query.data?.data ?? [], [query.data]);
  const total = query.data?.totalItems ?? 0;
  const totalPages = query.data?.totalPages ?? 1;
  const hasNextPage = !!query.data?.hasNextPage;
  const hasPreviousPage = !!query.data?.hasPreviousPage;
  const loading = query.isPending;
  const error = query.error?.message ?? null;

  useEffect(() => {
    if (!query.error) return;
    toast({
      title: "Não foi possível carregar as variáveis",
      description: query.error.message,
      variant: "destructive",
    });
  }, [query.error, toast]);

  // A busca vale para todas as variáveis, não só para a página aberta
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  // Depois de todos os hooks (regra de hooks do React)
  if (user && user.role !== RoleEnum.Admin) {
    return <Navigate to="/chamados" replace />;
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);

  function handleSaved() {
    // Variáveis mudaram: listagem, criação de chamado e detalhe dos chamados (nome / "variável excluída")
    void queryClient.invalidateQueries({ queryKey: queryKeys.variables });
    void invalidateTickets(queryClient);
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-3xl font-bold text-primary">Listagem de variáveis</h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Criar variável
          </Button>
          <div className="relative w-full sm:w-56">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nome da variável"
              className="w-full bg-background pr-9 sm:w-56"
            />
            <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[160px_1fr_2fr_100px_60px] gap-4 border-b border-border px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground lg:grid">
          <div>Atualizado em</div>
          <div>Nome da variável</div>
          <div>Descrição</div>
          <div>Peso</div>
          <div className="text-right" />
        </div>

        {loading && (
          <div className="divide-y divide-border">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="px-5 py-3">
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="px-6 py-16 text-center">
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        {!loading && !error && variables.length === 0 && (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-medium text-foreground">Nenhuma variável encontrada</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Crie variáveis para usá-las no cálculo de prioridade dos chamados.
            </p>
          </div>
        )}

        {!loading && !error && variables.length > 0 && (
          <div className="divide-y divide-border">
            {variables.map((v) => (
              <div
                key={v.id}
                className="grid grid-cols-2 gap-x-3 gap-y-2 px-5 py-2.5 transition hover:bg-muted/40 lg:grid-cols-[160px_1fr_2fr_100px_60px] lg:items-center lg:gap-4"
              >
                <div className="text-sm text-muted-foreground">{formatDateTime(v.updatedAt || v.createdAt)}</div>
                <div className="text-sm font-medium text-foreground">{v.name}</div>
                <div className="col-span-2 text-sm text-muted-foreground lg:col-span-1">
                  {v.description}
                </div>
                <div className="text-sm font-medium text-foreground">{v.weight.toFixed(2)}</div>
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => setEditing(v)}
                    className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    aria-label={`Editar variável ${v.name}`}
                  >
                    <Pencil className="size-4" />
                  </button>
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
            <span className="font-medium text-foreground">{total}</span> variáveis
          </p>
          <div className="flex items-center gap-2 sm:ml-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!hasPreviousPage || query.isFetching}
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
              disabled={!hasNextPage || query.isFetching}
              aria-label="Próxima página"
            >
              Próxima
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <VariableFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={handleSaved}
      />
      <VariableFormDialog
        open={!!editing}
        onOpenChange={(v) => !v && setEditing(null)}
        variable={editing}
        onSaved={handleSaved}
      />
    </div>
  );
}