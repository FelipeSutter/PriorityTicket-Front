import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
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
import { userService } from "@/lib/api/user.service";
import {
  PriorityLevelEnum,
  RoleEnum,
  STATUS_LABELS,
  StatusEnum,
  type Comment,
  type Ticket,
  type User,
} from "@/lib/api/models";
import { TicketStatusLabel } from "@/components/tickets/TicketStatusLabel";
import { TicketPriorityLabel } from "@/components/tickets/TicketPriorityLabel";
import { CommentItem } from "@/components/tickets/CommentItem";
import { formatDateTime, getInitials } from "@/lib/utils/avatar";
import { ApiError } from "@/lib/api/http";

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [creator, setCreator] = useState<User | null>(null);
  const [assignee, setAssignee] = useState<User | null>(null);

  const [comments, setComments] = useState<Comment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([ticketService.get(id), commentService.listByTicket(id).catch(() => [])])
      .then(([t, c]) => {
        if (cancelled) return;
        setTicket(t);
        setComments(c ?? []);
        // Buscar dados do criador / analista quando não vierem embutidos
        if (t.userId && !t.userName) {
          userService.get(t.userId).then(
            (u) => !cancelled && setCreator(u),
            () => undefined,
          );
        }
        if (t.userUpdatedId && !t.userUpdatedName) {
          userService.get(t.userUpdatedId).then(
            (u) => !cancelled && setAssignee(u),
            () => undefined,
          );
        }
      })
      .catch((err: ApiError) => {
        if (cancelled) return;
        setError(err.message);
        toast({
          title: "Não foi possível carregar o chamado",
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
  }, [id, toast]);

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
  // Pode alterar status: staff, não é o criador e (não tem analista OU é o analista responsável)
  const canChangeStatus = isStaff && !!ticket && !isCreator && !hasOtherAssignee;

  const handleChangeStatus = async (newStatus: string) => {
    if (!ticket || !user) return;
    const status = Number(newStatus) as StatusEnum;
    if (status === ticket.status) return;
    setUpdatingStatus(true);
    try {
      const updated = await ticketService.changeStatus(ticket.id, status, user.id);
      // Enriquece com dados do analista atuante caso o back-end não devolva
      setTicket({
        ...updated,
        userUpdatedId: updated.userUpdatedId ?? user.id,
        userUpdatedName: updated.userUpdatedName?.trim()
          ? updated.userUpdatedName
          : user.name,
        userUpdatedEmail: updated.userUpdatedEmail?.trim()
          ? updated.userUpdatedEmail
          : user.email,
      });
      toast({
        title: "Status atualizado",
        description: `Chamado agora está como "${STATUS_LABELS[status]}". Você foi atribuído como responsável.`,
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
      <div className="mb-6 flex items-center gap-3 text-sm text-muted-foreground">
        <Link to="/chamados" className="hover:text-foreground">
          Meus chamados
        </Link>
        <span>/</span>
        <span className="text-foreground">detalhes</span>
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="mb-3 -ml-2 text-muted-foreground"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft className="mr-1 size-4" /> Voltar
      </Button>

      <h1 className="mb-8 text-3xl font-bold text-primary">Chamado detalhado</h1>

      {loading && (
        <div className="grid gap-6 lg:grid-cols-2">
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
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Card esquerdo - dados do ticket */}
            <Card className="p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">{ticket.name}</h2>
                {canChangeStatus ? (
                  <Select
                    value={String(ticket.status)}
                    onValueChange={handleChangeStatus}
                    disabled={updatingStatus}
                  >
                    <SelectTrigger className="h-9 w-[180px] rounded-full border-border bg-background text-xs font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(StatusEnum)
                        .filter((v) => typeof v === "number")
                        .filter(
                          (s) =>
                            s !== StatusEnum.PENDENTE_PRIORIZACAO &&
                            s !== StatusEnum.REPRIORIZADO,
                        )
                        .map((s) => (
                          <SelectItem key={s} value={String(s)}>
                            {STATUS_LABELS[s as StatusEnum]}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <TicketStatusLabel status={ticket.status as StatusEnum} variant="pill" />
                )}
              </div>
              {isStaff && isCreator && (
                <p className="-mt-2 mb-4 text-xs italic text-muted-foreground">
                  Você criou este chamado e por isso não pode assumi-lo.
                </p>
              )}
              {isStaff && !isCreator && hasOtherAssignee && (
                <p className="-mt-2 mb-4 text-xs italic text-muted-foreground">
                  Este chamado já está atribuído a outro analista e não pode ser transferido.
                </p>
              )}
              <div className="mb-6">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Descrição</p>
                <p className="mt-1 text-sm text-foreground">{ticket.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Nível de prioridade
                  </p>
                  <TicketPriorityLabel
                    level={ticket.priorityLevel as PriorityLevelEnum}
                    className="mt-1 block"
                  />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Score de prioridade
                  </p>
                  <p className="mt-1 font-medium text-foreground">
                    {ticket.priorityScore.toFixed(2)}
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
                  <p className="mt-1 text-foreground">{formatDateTime(ticket.updatedAt)}</p>
                </div>
              </div>
            </Card>

            {/* Card direito - criador + analista + variáveis */}
            <Card className="p-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Usuário que criou o chamado
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                   <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {getInitials(ticket.userName ?? creator?.name ?? "")}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {ticket.userName ?? creator?.name ?? "—"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {ticket.userEmail ?? creator?.email ?? "—"}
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
                      {ticket.userUpdatedName || assignee?.name
                        ? getInitials(ticket.userUpdatedName ?? assignee?.name ?? "")
                        : "—"}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {ticket.userUpdatedName ?? assignee?.name ?? "Sem analista responsável"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {ticket.userUpdatedEmail ?? assignee?.email ?? "—"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <p className="text-sm font-medium text-foreground">Variáveis</p>
                <div className="mt-3 space-y-3">
                  {ticket.variables?.length ? (
                    ticket.variables.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-start justify-between gap-4 border-b border-border/60 pb-3 last:border-0"
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">{v.variableName}</p>
                          <p className="text-xs text-muted-foreground">Valor: {v.value}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">
                            Peso
                          </p>
                          <p className="text-sm font-medium text-foreground">
                            {v.weightApplied.toFixed(2)}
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

          {/* Comentários */}
          <Card className="mt-6 p-6">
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