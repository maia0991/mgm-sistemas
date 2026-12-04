import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutDashboard, LogOut } from "lucide-react";
import {
  adminMenus,
  clienteMenus,
  clienteMenusBloqueioParcial,
} from "./Topbar";

// Menu lateral fixo, só no computador (no celular há a barra inferior e o
// menu em grade). Todas as telas ficam visíveis, sem menus suspensos.
export default function DesktopSidebar() {
  const { pathname } = useLocation();
  const { role, bloqueioParcial, signOut } = useAuth();
  const isAdmin = role === "admin";

  const menus = isAdmin
    ? adminMenus
    : bloqueioParcial
    ? clienteMenusBloqueioParcial
    : clienteMenus;

  const inicio = isAdmin ? "/admin-dashboard" : "/app";
  const vistos = new Set<string>();

  return (
    <aside className="fixed bottom-0 left-0 top-20 z-40 hidden w-60 flex-col border-r border-border bg-background lg:flex">
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {!bloqueioParcial && (
          <ItemMenu to={inicio} label="Início" icon={LayoutDashboard} ativo={pathname === inicio} />
        )}

        {menus.map((menu) => {
          const links = menu.links.filter((l) => {
            const chave = l.to + l.label;
            if (vistos.has(chave)) return false;
            vistos.add(chave);
            return true;
          });
          if (links.length === 0) return null;
          return (
            <div key={menu.label}>
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {menu.label}
              </p>
              <div className="space-y-0.5">
                {links.map((link) => (
                  <ItemMenu
                    key={link.to + link.label}
                    to={link.to}
                    label={link.label}
                    icon={link.icon}
                    ativo={pathname === link.to}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-destructive transition hover:bg-destructive/10"
        >
          <LogOut className="h-4 w-4" />
          Sair
        </button>
      </div>
    </aside>
  );
}

function ItemMenu({
  to,
  label,
  icon: Icon,
  ativo,
}: {
  to: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  ativo: boolean;
}) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
        ativo
          ? "bg-primary/10 text-primary"
          : "text-foreground/80 hover:bg-muted hover:text-foreground"
      }`}
    >
      {Icon ? <Icon className="h-4 w-4 shrink-0" /> : null}
      {label}
    </Link>
  );
}
