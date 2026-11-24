import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { variableService } from "@/lib/api/variable.service";
import type { Variable } from "@/lib/api/models";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  variable?: Variable | null;
  onSaved?: () => void;
}

export function VariableFormDialog({ open, onOpenChange, variable, onSaved }: Props) {
  const { toast } = useToast();
  const isEdit = !!variable;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [weight, setWeight] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sumOthers, setSumOthers] = useState(0);
  const [loadingWeights, setLoadingWeights] = useState(false);

  useEffect(() => {
    if (open) {
      setName(variable?.name ?? "");
      setDescription(variable?.description ?? "");
      setWeight(variable ? String(variable.weight) : "");
      setLoadingWeights(true);
      variableService
        .list()
        .then((all) => {
          const total = all.reduce((s, v) => s + (v.weight ?? 0), 0);
          const own = variable?.weight ?? 0;
          setSumOthers(+(total - own).toFixed(2));
        })
        .catch(() => setSumOthers(0))
        .finally(() => setLoadingWeights(false));
    }
  }, [open, variable]);

  const weightNum = Number(weight);
  const maxAllowed = +(1 - sumOthers).toFixed(2);
  const valid =
    name.trim().length > 0 &&
    description.trim().length > 0 &&
    !Number.isNaN(weightNum) &&
    weightNum >= 0.01 &&
    weightNum <= 1.0 &&
    weightNum <= maxAllowed &&
    maxAllowed > 0;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        weight: weightNum,
      };
      if (isEdit && variable) {
        await variableService.update(variable.id, payload);
        toast({ title: "Variável atualizada com sucesso" });
      } else {
        await variableService.create(payload);
        toast({ title: "Variável criada com sucesso" });
      }
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast({
        title: isEdit ? "Erro ao atualizar variável" : "Erro ao criar variável",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!variable) return;
    setSaving(true);
    try {
      await variableService.remove(variable.id);
      toast({ title: "Variável excluída" });
      setConfirmDelete(false);
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast({
        title: "Erro ao excluir variável",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edição de variável" : "Criação de variável"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="space-y-1">
              <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Nome
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border-0 border-b border-input bg-transparent py-2 text-sm text-foreground outline-none focus:border-primary"
                placeholder="Ex.: Criticidade"
                autoFocus
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Descrição
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border-0 border-b border-input bg-transparent py-2 text-sm text-foreground outline-none focus:border-primary"
                placeholder="O quanto essa variável é crítica em um chamado"
              />
              <p className="text-xs text-muted-foreground">
                Coloque o nome ou breve um campo de poucas palavras
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Peso
              </label>
              <input
                type="number"
                step="0.01"
                min={0.01}
                max={maxAllowed > 0 ? maxAllowed : 1.0}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full border-0 border-b border-input bg-transparent py-2 text-sm text-foreground outline-none focus:border-primary"
                placeholder="0.35"
              />
              {loadingWeights ? (
                <p className="text-xs text-muted-foreground">Calculando peso disponível...</p>
              ) : maxAllowed <= 0 ? (
                <p className="text-xs text-feedback-danger">
                  Soma dos pesos já atingiu 1.0. Reduza o peso de outra variável antes de criar uma nova.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Peso disponível: <span className="font-medium text-foreground">{maxAllowed.toFixed(2)}</span>{" "}
                  (soma das outras variáveis: {sumOthers.toFixed(2)}). Total não pode ultrapassar 1.00.
                </p>
              )}
              {!loadingWeights && weightNum > maxAllowed && maxAllowed > 0 && (
                <p className="text-xs text-feedback-danger">
                  O peso informado ultrapassa o disponível ({maxAllowed.toFixed(2)}).
                </p>
              )}
            </div>

            {isEdit ? (
              <div className="flex gap-3 pt-2">
                <Button type="submit" className="flex-1" disabled={!valid || saving}>
                  {saving ? "Salvando..." : "Salvar"}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="flex-1"
                  disabled={saving}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="size-4" />
                  Excluir
                </Button>
              </div>
            ) : (
              <Button type="submit" className="w-full" disabled={!valid || saving}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            )}
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir variável?</AlertDialogTitle>
            <AlertDialogDescription>
              A variável "{variable?.name}" deixará de aparecer na criação de novos chamados e
              liberará o peso dela. Os chamados já criados continuam com a nota e o peso aplicados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={saving}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}