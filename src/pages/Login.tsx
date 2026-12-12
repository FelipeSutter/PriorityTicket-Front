import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, LogIn, Loader2 } from "lucide-react";
import supportIllustration from "@/assets/support-illustration.png";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login({ email, password });
      // Todo login começa na tela inicial (Meus chamados / ranking). Não volta para a última página
      // visitada: ela pode ser de outro usuário que usou o mesmo navegador.
      navigate("/chamados", { replace: true });
    } catch (err) {
      toast({
        title: "Não foi possível entrar",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-muted/40 via-background to-muted/20">
      {/* Left - Form */}
      <div className="flex w-full flex-col justify-center px-8 sm:px-12 lg:w-[520px] lg:px-16 relative">
        {/* Subtle background shapes */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -left-40 h-80 w-80 rounded-full bg-primary/5" />
          <div className="absolute -bottom-20 -right-20 h-60 w-60 rounded-full bg-accent/5" />
        </div>
        <div className="relative mx-auto w-full max-w-sm">
          {/* Brand */}
          <div className="mb-10">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Priority<span className="text-primary">Ticket</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              O sistema mais inteligente de priorização de chamados de TI
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-foreground">Entrar</h2>
              <p className="text-sm text-muted-foreground">
                Acesse sua conta para gerenciar seus chamados
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={showPassword}
                  className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full gap-2" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />}
              {submitting ? "Entrando..." : "Entrar"}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Não possui uma conta?{" "}
              <Link
                to="/register"
                className="font-medium text-primary hover:underline"
              >
                Cadastre-se
              </Link>
            </p>
          </form>
        </div>
      </div>

      {/* Right - Illustration */}
      <div className="hidden lg:flex lg:flex-1 items-center justify-center bg-gradient-to-br from-brand-light via-brand-dark to-brand-deepest relative overflow-hidden">
        {/* Decorative shapes */}
        <div className="absolute inset-0">
          <div className="absolute -top-20 -right-20 h-80 w-80 rounded-full bg-primary-foreground/10" />
          <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-primary-foreground/10" />
          <div className="absolute top-1/2 left-1/4 h-40 w-40 rounded-full bg-primary-foreground/5" />
          {/* Grid pattern */}
          <div className="absolute inset-0 opacity-[0.04]" style={{
            backgroundImage: 'radial-gradient(circle, hsl(var(--primary-foreground)) 1px, transparent 1px)',
            backgroundSize: '30px 30px'
          }} />
        </div>
        <div className="relative z-10 flex flex-col items-center gap-6 px-12 text-center">
          <img
            src={supportIllustration}
            alt="Suporte técnico"
            className="w-[340px] h-[340px] object-contain drop-shadow-2xl"
          />
          <div className="max-w-md">
            <h2 className="text-2xl font-bold text-primary-foreground">
              Priorização Inteligente
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-primary-foreground/80">
              Automatize a triagem dos seus chamados de TI com um modelo de
              pontuação ponderada e garanta que os problemas mais críticos
              sejam resolvidos primeiro.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
