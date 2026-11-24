import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
import type { Variable } from "@/lib/api/models";
import { ApiError } from "@/lib/api/http";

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

  const [variables, setVariables] = useState<Variable[]>([]);
  const [loadingVars, setLoadingVars] = useState(true);
  const [varsError, setVarsError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [values, setValues] = useState<Record<string, number | undefined>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingVars(true);
    variableService
      .list()
      .then((data) => {
        if (cancelled) return;
        setVariables(data ?? []);
      })
      .catch((err: ApiError) => {
        if (cancelled) return;
        setVarsError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingVars(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
    <div className="mx-auto max-w-3xl">
      {/* Breadcrumb */}
      <div className="mb-6 flex items-center gap-3 text-sm text-muted-foreground">
        <Link to="/chamados" className="hover:text-foreground">
          Meus chamados
        </Link>
        <span>/</span>
        <span className="text-foreground">novo chamado</span>
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="mb-3 -ml-2 text-muted-foreground"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft className="mr-1 size-4" /> Voltar
      </Button>

      <h1 className="mb-8 text-3xl font-bold text-primary">Criação de chamado</h1>

      {/* Formulário */}
      <Card className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-8">
            <div>
              <h2 className="text-base font-semibold text-foreground">Informações</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Configure as variáveis baseado no nível de prioridade do chamado.
              </p>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="title"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Título
              </Label>
              <Input
                id="title"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Digite um título para o chamado"
                className="rounded-none border-0 border-b border-border bg-transparent px-0 text-base shadow-none focus-visible:border-primary focus-visible:ring-0"
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="description"
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Descrição
              </Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva o que está acontecendo"
                rows={5}
                className="resize-none rounded-none border-0 border-b border-border bg-transparent px-0 text-base shadow-none focus-visible:border-primary focus-visible:ring-0"
                disabled={submitting}
              />
            </div>

            <div className="space-y-4 pt-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Variáveis
              </Label>

              {loadingVars && (
                <div className="space-y-3">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-14 w-full" />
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

              {!loadingVars &&
                variables.map((v) => (
                  <div key={v.id} className="space-y-1.5">
                    <Select
                      value={values[v.id] !== undefined ? String(values[v.id]) : undefined}
                      onValueChange={(val) =>
                        setValues((prev) => ({ ...prev, [v.id]: Number(val) }))
                      }
                      disabled={submitting}
                    >
                      <SelectTrigger className="h-12 w-full rounded-md border-border bg-background text-base">
                        <SelectValue placeholder={v.name} />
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
                      <p className="text-xs italic text-muted-foreground">{v.description}</p>
                    )}
                  </div>
                ))}
            </div>

            <p className="text-sm text-muted-foreground">
              Será feito um cálculo de priorização em cima das variáveis e dos valores informados
              antes da atuação do chamado.
            </p>

            <Button
              type="submit"
              className="h-12 w-full bg-foreground text-background hover:bg-foreground/90"
              disabled={!canSubmit || submitting}
            >
              {submitting ? "Criando chamado..." : "Criar chamado"}
            </Button>
          </form>
      </Card>
    </div>
  );
}
