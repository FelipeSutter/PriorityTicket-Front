import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { ticketService } from "@/lib/api/ticket.service";
import { commentService } from "@/lib/api/comment.service";
import { variableService } from "@/lib/api/variable.service";
import { calculateScore, priorityFromScore } from "@/lib/api/priority";
import {
  FINAL_STATUSES,
  FINISHED_STATUSES,
  MANUAL_STATUSES,
  PRIORITY_LABELS,
  PriorityLevelEnum,
  RoleEnum,
  STATUS_LABELS,
  StatusEnum,
  type Comment,
  type Ticket,
} from "@/lib/api/models";
import { TicketStatusLabel } from "@/components/tickets/TicketStatusLabel";
import { TicketPriorityLabel } from "@/components/tickets/TicketPriorityLabel";
import { CommentItem } from "@/components/tickets/CommentItem";
import { TicketHistory } from "@/components/tickets/TicketHistory";
import { formatDateTime, getInitials } from "@/lib/utils/avatar";
import { invalidateTickets, queryKeys } from "@/lib/api/queries";

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const queryClient = useQueryClient();
  const [updatingStatus, setUpdatingStatus] = useState(false);
  // Fechar/cancelar é definitivo: pede confirmação antes
  const [confirmFinalStatus, setConfirmFinalStatus] = useState<StatusEnum | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  // Repriorização: prévia calculada com os pesos atuais das variáveis
  const [repriOpen, setRepriOpen] = useState(false);
  const [repriLoading, setRepriLoading] = useState(false);
  const [repriSaving, setRepriSaving] = useState(false);
  const [repriPreview, setRepriPreview] = useState<{
    score: number;
    level: PriorityLevelEnum;
    changedWeights: number;
  } | null>(null);

  const ticketQuery = useQuery({
    queryKey: queryKeys.ticket(id ?? ""),
    queryFn: () => ticketService.get(id!),
    enabled: !!id,
    // Recém-criado: a API prioriza em segundo plano; a tela se atualiza sozinha até terminar
    refetchInterval: (q) => (q.state.data?.status === StatusEnum.PENDENTE_PRIORIZACAO ? 2_000 : false),
  });
  const commentsQuery = useQuery({
    queryKey: queryKeys.comments(id ?? ""),
    queryFn: () => commentService.listByTicket(id!).catch(() => [] as Comment[]),
    enabled: !!id,
  });

  const ticket = ticketQuery.data ?? null;
  const comments = commentsQuery.data ?? [];
  const loading = ticketQuery.isPending;
  const error = ticketQuery.error?.message ?? null;

  useEffect(() => {
    if (!ticketQuery.error) return;
    toast({
      title: "Não foi possível carregar o chamado",
      description: ticketQuery.error.message,
      variant: "destructive",
    });
  }, [ticketQuery.error, toast]);

  /** Mostra o chamado devolvido pela API e invalida listagens/histórico (front) */
  const applyUpdatedTicket = (updated: Ticket) => {
    queryClient.setQueryData(queryKeys.ticket(updated.id), updated);
    void invalidateTickets(queryClient);
  };

  const setComments = (update: (prev: Comment[]) => Comment[]) =>
    queryClient.setQueryData<Comment[]>(queryKeys.comments(id ?? ""), (prev) => update(prev ?? []));

  const handlePostComment = async () => {
    if (!id || !commentDraft.trim()) return;
    setPostingComment(true);
    try {
      const created = await commentService.create({ content: commentDraft.trim(), ticketId: id });
      // Enriquece com dados do usuário atual caso o back-end não devolva
      const enriched: Comment = {
        ...created,
        userId: created.userId ?? user?.id ?? "",
        userName: created.userName?.trim() ? created.userName : user?.name ?? "",
      };
      setComments((prev) => [...prev, enriched]);
      setCommentDraft("");
    } catch (err) {
      toast({
        title: "Não foi possível enviar o comentário",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setPostingComment(false);
    }
  };

  const handleEditComment = async (commentId: string, content: string) => {
    try {
      const updated = await commentService.update(commentId, content);
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      toast({ title: "Comentário atualizado" });
    } catch (err) {
      toast({
        title: "Erro ao editar comentário",
        description: (err as Error).message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await commentService.remove(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      toast({ title: "Comentário excluído" });
    } catch (err) {
      toast({
        title: "Erro ao excluir comentário",
        description: (err as Error).message,
        variant: "destructive",
      });
    }
  };

  const isStaff =
    !!user && (user.role === RoleEnum.Admin || user.role === RoleEnum.Manager);
  const isCreator = !!user && !!ticket && ticket.userId === user.id;
  const hasOtherAssignee =
    !!user && !!ticket && !!ticket.userUpdatedId && ticket.userUpdatedId !== user.id;
  const isPending = !!ticket && ticket.status === StatusEnum.PENDENTE_PRIORIZACAO;
  const isFinal = !!ticket && FINAL_STATUSES.includes(ticket.status);
  // Pode alterar status: staff, não é o criador, (não tem analista OU é o analista responsável),
  // o chamado já foi priorizado e não foi encerrado (Fechado/Cancelado). A API valida as mesmas regras.
  const canChangeStatus = isStaff && !!ticket && !isCreator && !hasOtherAssignee && !isPending && !isFinal;
  const isFinished = !!ticket && FINISHED_STATUSES.includes(ticket.status);
  // Pode repriorizar: Analista/Admin, chamado já priorizado e ainda não finalizado (regra também da API)
  const canReprioritize = isStaff && !!ticket && !isPending && !isFinished;

  const openReprioritize = async () => {
    if (!ticket) return;
    setRepriOpen(true);
    setRepriPreview(null);
    setRepriLoading(true);
    try {
      // Sempre os pesos atuais (staleTime 0), mas reaproveita o cache se outra tela acabou de buscar
      const active = await queryClient.fetchQuery({
        queryKey: queryKeys.activeVariables,
        queryFn: () => variableService.list(),
        staleTime: 0,
      });
      const weightById = new Map(active.map((v) => [v.id, v.weight]));
      const items = (ticket.variables ?? []).map((v) => ({
        value: v.value,
        // Mesma regra do back-end: peso atual da variável; se foi excluída, o peso aplicado
        weight: weightById.get(v.variableId) ?? Number(v.weightApplied),
      }));
      const changedWeights = (ticket.variables ?? []).filter(
        (v) => weightById.has(v.variableId) && weightById.get(v.variableId) !== Number(v.weightApplied),
      ).length;
      const score = calculateScore(items);
      setRepriPreview({ score, level: priorityFromScore(score), changedWeights });
    } catch {
      setRepriPreview(null);
    } finally {
      setRepriLoading(false);
    }
  };

  const handleReprioritize = async () => {
    if (!ticket) return;
    const previous = { score: Number(ticket.priorityScore), level: ticket.priorityLevel };
    setRepriSaving(true);
    try {
      const updated = await ticketService.reprioritize(ticket.id);
      applyUpdatedTicket(updated);
      setRepriOpen(false);
      toast({
        title: "Chamado repriorizado",
        description: `Score ${previous.score.toFixed(2)} (${PRIORITY_LABELS[previous.level]}) → ${Number(
          updated.priorityScore,
        ).toFixed(2)} (${PRIORITY_LABELS[updated.priorityLevel]}).`,
      });
    } catch (err) {
      toast({
        title: "Não foi possível repriorizar",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setRepriSaving(false);
    }
  };

  const handleChangeStatus = (newStatus: string) => {
    if (!ticket) return;
    const status = Number(newStatus) as StatusEnum;
    if (status === ticket.status) return;
    if (FINAL_STATUSES.includes(status)) {
      setConfirmFinalStatus(status);
      return;
    }
    void applyStatus(status);
  };

  const applyStatus = async (status: StatusEnum) => {
    if (!ticket || !user) return;
    setUpdatingStatus(true);
    try {
      const updated = await ticketService.changeStatus(ticket.id, status, user.id);
      applyUpdatedTicket(updated);
      setConfirmFinalStatus(null);
      toast({
        title: "Status atualizado",
        description:
          status === StatusEnum.ABERTO
            ? "Chamado devolvido para a fila: você não é mais o responsável e outro analista pode assumi-lo."
            : FINAL_STATUSES.includes(status)
              ? `Chamado encerrado como "${STATUS_LABELS[status]}". Ele não poderá mais ser alterado.`
              : `Chamado agora está como "${STATUS_LABELS[status]}". Você é o analista responsável.`,
      });
    } catch (err) {
      toast({
        title: "Não foi possível atualizar o status",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl">
      {/* Breadcrumb + back */}
      <div className="mb-3 flex items-center gap-3 text-sm text-muted-foreground">
        <Link to="/chamados" className="hover:text-foreground">
          Meus chamados
        </Link>
        <span>/</span>
        <span className="text-foreground">detalhes</span>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="mr-1 size-4" /> Voltar
        </Button>
        <h1 className="text-3xl font-bold text-primary">Chamado detalhado</h1>
      </div>

      {loading && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      )}

      {!loading && error && (
        <Card className="px-6 py-12 text-center">
          <p className="text-sm text-destructive">{error}</p>
        </Card>
      )}

      {!loading && !error && ticket && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Card esquerdo - dados do ticket */}
            <Card className="p-5">
              <div className="mb-4 flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">{ticket.name}</h2>
                {canChangeStatus ? (
                  <Select
                    value={String(ticket.status)}
                    onValueChange={handleChangeStatus}
                    disabled={updatingStatus}
                  >
                    <SelectTrigger
                      className="h-10 w-[210px] rounded-full border-border bg-background text-xs font-medium"
                      aria-label="Alterar status do chamado"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {/* Status definido pelo sistema (ex.: Repriorizado) aparece só como valor atual */}
                      {!MANUAL_STATUSES.includes(ticket.status) && (
                        <SelectItem value={String(ticket.status)} disabled>
                          <TicketStatusLabel status={ticket.status} />
                        </SelectItem>
                      )}
                      {MANUAL_STATUSES.map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          <TicketStatusLabel status={s} />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <TicketStatusLabel status={ticket.status as StatusEnum} />
                )}
              </div>
              {isStaff && isCreator && (
                <p className="-mt-2 mb-4 text-xs italic text-muted-foreground">
                  Você criou este chamado e por isso não pode assumi-lo.
                </p>
              )}
              {isStaff && isFinal && (
                <p className="-mt-2 mb-4 text-xs italic text-muted-foreground">
                  Chamado encerrado: fechados e cancelados não podem mais ser alterados.
                </p>
              )}
              {isStaff && !isCreator && !hasOtherAssignee && isPending && (
                <p className="-mt-2 mb-4 text-xs italic text-muted-foreground">
                  O chamado está sendo priorizado. Esta tela se atualiza sozinha em instantes.
                </p>
              )}
              {isStaff && !isCreator && hasOtherAssignee && !isFinal && (
                <p className="-mt-2 mb-4 text-xs italic text-muted-foreground">
                  Este chamado já está atribuído a outro analista e não pode ser transferido.
                </p>
              )}
              <div className="mb-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Descrição</p>
                <p className="mt-1 text-sm text-foreground">{ticket.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Nível de prioridade
                  </p>
                  <TicketPriorityLabel
                    level={ticket.priorityLevel as PriorityLevelEnum}
                    className="mt-1"
                  />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Score de prioridade
                  </p>
                  <p className="mt-1 font-medium text-foreground">
                    {isPending ? "Aguardando priorização" : Number(ticket.priorityScore).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Criado em</p>
                  <p className="mt-1 text-foreground">{formatDateTime(ticket.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Atualizado em
                  </p>
                  <p className="mt-1 text-foreground">{formatDateTime(ticket.updatedAt ?? ticket.createdAt)}</p>
                </div>
              </div>
              {canReprioritize && (
                <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">
                    Recalcula o score com os pesos atuais das variáveis.
                  </p>
                  <Button variant="outline" size="sm" onClick={openReprioritize} disabled={repriSaving}>
                    <RefreshCw className="mr-1 size-4" /> Repriorizar
                  </Button>
                </div>
              )}
            </Card>

            {/* Card direito - criador + analista + variáveis */}
            <Card className="p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Usuário que criou o chamado
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                   <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {getInitials(ticket.userName ?? "")}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {ticket.userName ?? "—"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {ticket.userEmail ?? "—"}
                      </p>
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Analista responsável
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                   <div className="flex size-10 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                      {ticket.userUpdatedName ? getInitials(ticket.userUpdatedName) : "—"}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {ticket.userUpdatedName ?? "Sem analista responsável"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {ticket.userUpdatedEmail ?? "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm font-medium text-foreground">Variáveis</p>
                <div className="mt-2 space-y-2">
                  {ticket.variables?.length ? (
                    ticket.variables.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-4 border-b border-border/60 pb-2 last:border-0"
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {v.variableName}
                            {v.variableDeleted && (
                              <span className="ml-2 text-xs font-normal italic text-muted-foreground">
                                (variável excluída)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">Valor: {v.value}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">
                            Peso aplicado{" "}
                            <span className="font-medium text-foreground">
                              {Number(v.weightApplied).toFixed(2)}
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {v.value} × {Number(v.weightApplied).toFixed(2)} ={" "}
                            <span className="font-medium text-foreground">
                              {(v.value * Number(v.weightApplied)).toFixed(2)}
                            </span>
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhuma variável registrada.</p>
                  )}
                </div>
              </div>
            </Card>
          </div>

          <AlertDialog open={repriOpen} onOpenChange={(open) => !repriSaving && setRepriOpen(open)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Repriorizar chamado?</AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <p>
                      O score será recalculado com os pesos atuais das variáveis (as notas do chamado
                      não mudam) e o status passará para "{STATUS_LABELS[StatusEnum.REPRIORIZADO]}".
                    </p>
                    {repriLoading && <Skeleton className="h-14 w-full" />}
                    {!repriLoading && repriPreview && (
                      <div className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3">
                        <div>
                          <p className="text-xs uppercase tracking-wide">Atual</p>
                          <p className="font-medium text-foreground">
                            {Number(ticket.priorityScore).toFixed(2)} ·{" "}
                            {PRIORITY_LABELS[ticket.priorityLevel]}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-wide">Após repriorizar</p>
                          <p className="font-medium text-foreground">
                            {repriPreview.score.toFixed(2)} · {PRIORITY_LABELS[repriPreview.level]}
                          </p>
                        </div>
                        <p className="col-span-2 text-xs">
                          {repriPreview.changedWeights > 0
                            ? `${repriPreview.changedWeights} variável(is) com peso diferente do usado no último cálculo.`
                            : "Os pesos não mudaram desde o último cálculo: o score deve continuar o mesmo."}
                        </p>
                      </div>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={repriSaving}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    void handleReprioritize();
                  }}
                  disabled={repriSaving || repriLoading}
                >
                  {repriSaving ? "Repriorizando..." : "Repriorizar"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog
            open={confirmFinalStatus !== null}
            onOpenChange={(open) => !open && !updatingStatus && setConfirmFinalStatus(null)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {confirmFinalStatus === StatusEnum.CANCELADO ? "Cancelar chamado?" : "Fechar chamado?"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmFinalStatus === StatusEnum.CANCELADO
                    ? "O chamado será encerrado sem solução. "
                    : "O chamado será encerrado definitivamente. "}
                  Depois disso, o status não poderá mais ser alterado nem o chamado repriorizado.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={updatingStatus}>Voltar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    if (confirmFinalStatus !== null) void applyStatus(confirmFinalStatus);
                  }}
                  disabled={updatingStatus}
                  className={
                    confirmFinalStatus === StatusEnum.CANCELADO
                      ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      : undefined
                  }
                >
                  {updatingStatus
                    ? "Salvando..."
                    : confirmFinalStatus === StatusEnum.CANCELADO
                      ? "Cancelar chamado"
                      : "Fechar chamado"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <TicketHistory ticketId={ticket.id} />

          {/* Comentários */}
          <Card className="mt-4 p-5">
            <h3 className="text-lg font-semibold text-primary">Comentários</h3>
            <div className="mt-4 rounded-lg border border-border bg-muted/40 p-3">
              <Textarea
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Escreva aqui o seu comentário"
                rows={2}
                className="resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={handlePostComment}
                  disabled={postingComment || !commentDraft.trim()}
                >
                  Enviar
                </Button>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {comments.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Ainda não há comentários neste chamado.
                </p>
              )}
              {comments.map((c) => (
                <CommentItem
                  key={c.id}
                  comment={c}
                  canEdit={!!user && user.id === c.userId}
                  onSave={handleEditComment}
                  onDelete={handleDeleteComment}
                />
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}