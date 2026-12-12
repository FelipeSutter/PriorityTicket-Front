import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  ChevronDown,
  GitCompareArrows,
  LayoutDashboard,
  LayoutList,
  Plus,
  Settings2,
  Users,
  LogOut,
  User as UserIcon,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/contexts/AuthContext";
import { RoleEnum, ROLE_LABELS } from "@/lib/api/models";
import { getInitials } from "@/lib/utils/avatar";
import { cn } from "@/lib/utils";
import { ProfileDialog } from "@/components/profile/ProfileDialog";

const baseItems = [
  { title: "Meus chamados", url: "/chamados", icon: LayoutList },
  { title: "Criar chamado", url: "/chamados/novo", icon: Plus },
];

const adminItems = [
  { title: "Variáveis", url: "/admin/variaveis", icon: Settings2 },
  { title: "Usuários", url: "/admin/usuarios", icon: Users },
];

/** Submenu "Dashboards" (Analista/Admin) */
const dashboardItems = [
  { title: "Dashboards gerais", url: "/dashboards/gerais", icon: BarChart3 },
  { title: "Comparação de modelos", url: "/dashboards/comparacao", icon: GitCompareArrows },
];

const itemClass =
  "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition hover:bg-sidebar-accent hover:text-sidebar-foreground";
const activeItemClass = "!bg-primary !text-primary-foreground hover:!bg-primary";

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const items = user?.role === RoleEnum.Admin ? [...baseItems, ...adminItems] : baseItems;
  const isStaff = user?.role === RoleEnum.Admin || user?.role === RoleEnum.Manager;
  const inDashboards = location.pathname.startsWith("/dashboards");
  const [dashboardsOpen, setDashboardsOpen] = useState(inDashboards);

  // Entrar numa página de dashboard (link direto, voltar do navegador) abre o grupo
  useEffect(() => {
    if (inDashboards) setDashboardsOpen(true);
  }, [inDashboards]);

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border/50 p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-sidebar-foreground">
            <span className="text-sm font-semibold">PT</span>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-sidebar-foreground">PriorityTicket</p>
              <p className="truncate text-xs font-medium text-primary-foreground/60">
                {user ? ROLE_LABELS[user.role] : ""}
              </p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild tooltip={item.title}>
                    <NavLink
                      to={item.url}
                      end
                      className={cn(itemClass)}
                      activeClassName={activeItemClass}
                    >
                      <item.icon className="size-4 shrink-0" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}

              {isStaff && (
                <Collapsible open={dashboardsOpen} onOpenChange={setDashboardsOpen} asChild>
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        tooltip="Dashboards"
                        aria-expanded={dashboardsOpen}
                        // Com o menu recolhido (só ícones) o submenu fica oculto: o ícone leva direto aos dashboards
                        onClick={(e) => {
                          if (collapsed) {
                            e.preventDefault();
                            navigate("/dashboards/gerais");
                          }
                        }}
                        className={cn(itemClass, "h-auto", inDashboards && "text-sidebar-foreground")}
                      >
                        <LayoutDashboard className="size-4 shrink-0" />
                        {!collapsed && <span>Dashboards</span>}
                        {!collapsed && (
                          <ChevronDown
                            className={cn("ml-auto size-4 transition-transform", dashboardsOpen && "rotate-180")}
                            aria-hidden="true"
                          />
                        )}
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub className="mx-0 ml-4 mt-1 px-2">
                        {dashboardItems.map((item) => (
                          <SidebarMenuSubItem key={item.url}>
                            <NavLink to={item.url} end className={cn(itemClass, "gap-2 px-2 py-1.5 text-[13px]")} activeClassName={activeItemClass}>
                              <item.icon className="size-4 shrink-0" />
                              <span className="truncate">{item.title}</span>
                            </NavLink>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/50 p-3">
        {user && (
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-md p-1 text-left transition hover:bg-sidebar-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                // Expandido, o nome e o e-mail visíveis já nomeiam o botão (WCAG 2.5.3); recolhido, só há as iniciais
                aria-label={collapsed ? `Abrir menu do usuário ${user.name}` : undefined}
                title="Abrir menu do usuário"
              >
                <div
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-semibold text-sidebar-foreground"
                >
                  {getInitials(user.name)}
                </div>
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-sidebar-foreground">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-sidebar-foreground/60">{user.email}</p>
                  </div>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="right"
              align="end"
              sideOffset={12}
              className="w-56 border-sidebar-border bg-sidebar p-2 text-sidebar-foreground"
            >
              <p className="px-2 py-1.5 text-xs font-medium uppercase tracking-wide text-sidebar-foreground/50">
                Opções
              </p>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setProfileOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition hover:bg-sidebar-accent"
              >
                <UserIcon className="size-4" />
                Perfil
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-feedback-danger transition hover:bg-sidebar-accent"
              >
                <LogOut className="size-4" />
                Sair
              </button>
            </PopoverContent>
          </Popover>
        )}
        <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
      </SidebarFooter>
    </Sidebar>
  );
}