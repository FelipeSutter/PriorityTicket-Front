import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { variableService } from "@/lib/api/variable.service";
import { ticketService } from "@/lib/api/ticket.service";
import { invalidateTickets, queryKeys } from "@/lib/api/queries";

const VALUE_OPTIONS = [
  { value: 5, label: "5 - Muito alto" },
  { value: 4, label: "4 - Alto" },
  { value: 3, label: "3 - Médio" },
  { value: 2, label: "2 - Baixo" },
  { value: 1, label: "1 - Muito baixo" },
];

export default function CreateTicket() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const queryClient = useQueryClient();
  const variablesQuery = useQuery({
    queryKey: queryKeys.activeVariables,
    queryFn: () => variableService.list(),
  });
  const variables = useMemo(() => variablesQuery.data ?? [], [variablesQuery.data]);
  const loadingVars = variablesQuery.isPending;
  const varsError = variablesQuery.error?.message ?? null;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [values, setValues] = useState<Record<string, number | undefined>>({});
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = useMemo(() => {
    if (!name.trim() || !description.trim()) return false;
    if (variables.length === 0) return false;
    return variables.every((v) => typeof values[v.id] === "number");
  }, [name, description, variables, values]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!canSubmit) {
      toast({
        title: "Preencha todos os campos",
        description: "Informe título, descrição e o valor de cada variável.",
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    try {
      const ticket = await ticketService.create({
        name: name.trim(),
        description: description.trim(),
        userId: user.id,
        variables: variables.map((v) => ({
          variableId: v.id,
          value: values[v.id] as number,
        })),
      });
      void invalidateTickets(queryClient);
      toast({
        title: "Chamado criado",
        description: "Seu chamado foi registrado e priorizado.",
      });
      navigate(`/chamados/${ticket.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao criar chamado";
      toast({ title: "Falha ao criar chamado", description: message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      {/* Breadcrumb */}
      <div className="mb-3 flex items-center gap-3 text-sm text-muted-foreground">
        <Link to="/chamados" className="hover:text-foreground">
          Meus chamados
        </Link>
        <span>/</span>
        <span className="text-foreground">novo chamado</span>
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
        <h1 className="text-3xl font-bold text-primary">Criação de chamado</h1>
      </div>

      {/* Formulário */}
      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">Informações</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Descreva o problema e informe um valor de 1 a 5 para cada variável.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="title" className="text-sm font-medium">
              Título
            </Label>
            <Input
              id="title"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Digite um título para o chamado"
              disabled={submitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-sm font-medium">
              Descrição
            </Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva o que está acontecendo"
              rows={3}
              className="resize-y"
              disabled={submitting}
            />
          </div>

          <fieldset className="space-y-3">
            <legend className="mb-1 text-sm font-medium text-foreground">Variáveis</legend>

            {loadingVars && (
              <div className="grid gap-4 md:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            )}

            {!loadingVars && varsError && (
              <p className="text-sm text-destructive">
                Não foi possível carregar variáveis: {varsError}
              </p>
            )}

            {!loadingVars && !varsError && variables.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Nenhuma variável cadastrada. Solicite ao administrador para configurar.
              </p>
            )}

            {!loadingVars && variables.length > 0 && (
              <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
                {variables.map((v) => (
                  <div key={v.id} className="space-y-1.5">
                    <Label htmlFor={`var-${v.id}`} className="text-sm font-medium">
                      {v.name}
                    </Label>
                    <Select
                      value={values[v.id] !== undefined ? String(values[v.id]) : undefined}
                      onValueChange={(val) =>
                        setValues((prev) => ({ ...prev, [v.id]: Number(val) }))
                      }
                      disabled={submitting}
                    >
                      <SelectTrigger
                        id={`var-${v.id}`}
                        className="w-full bg-background"
                        aria-describedby={v.description ? `var-desc-${v.id}` : undefined}
                      >
                        <SelectValue placeholder="Selecione um valor" />
                      </SelectTrigger>
                      <SelectContent>
                        {VALUE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={String(opt.value)}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {v.description && (
                      <p id={`var-desc-${v.id}`} className="text-xs text-muted-foreground">
                        {v.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </fieldset>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              A prioridade é calculada a partir dos valores informados assim que o chamado é aberto.
            </p>
            <Button type="submit" className="sm:min-w-40" disabled={!canSubmit || submitting}>
              {submitting ? "Criando chamado..." : "Criar chamado"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}