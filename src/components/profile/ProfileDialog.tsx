import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { userService } from "@/lib/api/user.service";
import { ROLE_LABELS } from "@/lib/api/models";
import { invalidateTickets, queryKeys } from "@/lib/api/queries";
import { ChangePasswordDialog } from "./ChangePasswordDialog";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function ProfileDialog({ open, onOpenChange }: Props) {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);

  useEffect(() => {
    if (open && user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [open, user]);

  if (!user) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      // Sem "role" no corpo: o back-end mantém a função atual do usuário
      const updated = await userService.update(user.id, { name: name.trim(), email: email.trim() });
      updateUser({ name: updated?.name ?? name.trim(), email: updated?.email ?? email.trim() });
      // Nome/e-mail aparecem nos chamados, no histórico e na lista de usuários
      void invalidateTickets(queryClient);
      void queryClient.invalidateQueries({ queryKey: queryKeys.users });
      toast({ title: "Perfil atualizado com sucesso" });
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Erro ao atualizar perfil",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog open={open && !changePwOpen} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Perfil</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-name" className="text-xs uppercase tracking-wide text-muted-foreground">
                Nome
              </Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-email" className="text-xs uppercase tracking-wide text-muted-foreground">
                E-mail
              </Label>
              <Input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Função</Label>
              <Input value={ROLE_LABELS[user.role]} disabled />
            </div>

            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Senha</Label>
              <div className="flex items-center gap-2">
                <Input value="••••••••••" disabled className="flex-1" />
                <Button type="button" variant="outline" onClick={() => setChangePwOpen(true)}>
                  Alterar
                </Button>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ChangePasswordDialog
        open={changePwOpen}
        onOpenChange={setChangePwOpen}
        onBack={() => setChangePwOpen(false)}
      />
    </>
  );
}