import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { userService } from "@/lib/api/user.service";
import { ROLE_LABELS, RoleEnum, type User } from "@/lib/api/models";
import { formatDateTime } from "@/lib/utils/avatar";
import { invalidateTickets, queryKeys } from "@/lib/api/queries";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

export default function AdminUsers() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [toDelete, setToDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.usersPage(page, PAGE_SIZE, debouncedSearch),
    queryFn: () => userService.listPaged({ page, pageSize: PAGE_SIZE, search: debouncedSearch }),
    placeholderData: keepPreviousData,
  });
  const users = useMemo(() => query.data?.data ?? [], [query.data]);
  const total = query.data?.totalItems ?? 0;
  const totalPages = query.data?.totalPages ?? 1;
  const hasNextPage = !!query.data?.hasNextPage;
  const hasPreviousPage = !!query.data?.hasPreviousPage;
  const loading = query.isPending;
  const error = query.error?.message ?? null;

  useEffect(() => {
    if (!query.error) return;
    toast({
      title: "Não foi possível carregar os usuários",
      description: query.error.message,
      variant: "destructive",
    });
  }, [query.error, toast]);

  // A busca vale para todos os usuários, não só para a página aberta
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

  async function handleConfirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await userService.remove(toDelete.id);
      toast({ title: "Usuário excluído com sucesso" });
      setToDelete(null);
      // Exclusão em cascata: some da lista de usuários e mexe em chamados e históricos
      void queryClient.invalidateQueries({ queryKey: queryKeys.users });
      void invalidateTickets(queryClient);
    } catch (err) {
      toast({
        title: "Erro ao excluir usuário",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-3xl font-bold text-primary">Usuários</h1>
        <div className="relative w-full sm:w-56">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nome ou usuário"
            className="w-full bg-background pr-9 sm:w-56"
          />
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[160px_1fr_1.4fr_180px_60px] gap-4 border-b border-border px-5 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground lg:grid">
          <div>Atualizado em</div>
          <div>Nome do usuário</div>
          <div>E-mail</div>
          <div>Função</div>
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

        {!loading && !error && users.length === 0 && (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-medium text-foreground">Nenhum usuário encontrado</p>
          </div>
        )}

        {!loading && !error && users.length > 0 && (
          <div className="divide-y divide-border">
            {users.map((u) => {
              const isSelf = u.id === user?.id;
              return (
                <div
                  key={u.id}
                  className="grid grid-cols-2 gap-x-3 gap-y-2 px-5 py-2.5 transition hover:bg-muted/40 lg:grid-cols-[160px_1fr_1.4fr_180px_60px] lg:items-center lg:gap-4"
                >
                  <div className="text-sm text-muted-foreground">{formatDateTime(u.updatedAt || u.createdAt)}</div>
                  <div className="text-sm font-medium text-foreground">{u.name}</div>
                  <div className="text-sm text-muted-foreground">{u.email}</div>
                  <div className="text-sm text-foreground">{ROLE_LABELS[u.role]}</div>
                  <div className="text-right">
                    <button
                      type="button"
                      onClick={() => setToDelete(u)}
                      disabled={isSelf}
                      title={isSelf ? "Você não pode excluir a si mesmo" : `Excluir ${u.name}`}
                      className="inline-flex size-8 items-center justify-center rounded-md bg-destructive text-destructive-foreground transition hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`Excluir usuário ${u.name}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {!loading && !error && total > 0 && (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            Exibindo <span className="font-medium text-foreground">{rangeStart}</span>–
            <span className="font-medium text-foreground">{rangeEnd}</span> de{" "}
            <span className="font-medium text-foreground">{total}</span> usuários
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

      <AlertDialog open={!!toDelete} onOpenChange={(v) => !v && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O usuário{" "}
              <span className="font-medium text-foreground">{toDelete?.name}</span> (
              {toDelete?.email}) será removido permanentemente, junto com os chamados que ele
              abriu e os comentários dele. Os chamados que ele assumiu como analista continuam
              existindo, sem analista responsável.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}