import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { userService } from "@/lib/api/user.service";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onBack?: () => void;
}

export function ChangePasswordDialog({ open, onOpenChange, onBack }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (newPassword.length < 6) {
      toast({
        title: "Senha muito curta",
        description: "A nova senha deve ter ao menos 6 caracteres.",
        variant: "destructive",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        title: "Senhas não coincidem",
        description: "A nova senha e a confirmação não coincidem.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      await userService.changePassword(user.id, {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      toast({ title: "Senha alterada com sucesso" });
      reset();
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Erro ao alterar senha",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Voltar"
              >
                <ArrowLeft className="size-4" />
              </button>
            )}
            Alterar senha
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label
              htmlFor="current-password"
              className="text-xs uppercase tracking-wide text-muted-foreground"
            >
              Senha atual
            </Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Digite sua senha atual"
              required
            />
          </div>
          <div className="space-y-2">
            <Label
              htmlFor="new-password"
              className="text-xs uppercase tracking-wide text-muted-foreground"
            >
              Nova senha
            </Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Digite sua nova senha"
              minLength={6}
              required
            />
            <p className="text-xs text-muted-foreground">Mínimo de 6 dígitos</p>
          </div>
          <div className="space-y-2">
            <Label
              htmlFor="confirm-password"
              className="text-xs uppercase tracking-wide text-muted-foreground"
            >
              Confirmar nova senha
            </Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirme sua nova senha"
              minLength={6}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
