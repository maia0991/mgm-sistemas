import { Link, useLocation } from "react-router-dom";
import { Home, FileText, Plus, ArrowDownToLine, Menu } from "lucide-react";

// Barra de navegação fixa no rodapé, só no celular/tablet (no computador o
// menu fica no topo). Dá acesso com um toque às telas mais usadas.
export default function BottomNav({
  onAbrirMenu,
  menuAberto,
}: {
  onAbrirMenu: () => void;
  menuAberto: boolean;
}) {
  const { pathname } = useLocation();

  const itens = [
    { to: "/app", label: "Início", icon: Home },
    { to: "/alugueis", label: "Aluguéis", icon: FileText },
    { to: "/novo-aluguel", label: "Novo", icon: Plus, destaque: true },
    { to: "/devolucao", label: "Devolução", icon: ArrowDownToLine },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {itens.map(({ to, label, icon: Icon, destaque }) => {
          const ativo = !menuAberto && pathname === to;
          if (destaque) {
            return (
              <Link
                key={to}
                to={to}
                className="flex flex-col items-center justify-center gap-0.5"
                aria-label="Novo aluguel"
              >
                <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="text-[10px] font-semibold text-primary">{label}</span>
              </Link>
            );
          }
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
                ativo ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onAbrirMenu}
          className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
            menuAberto ? "text-primary" : "text-muted-foreground"
          }`}
        >
          <Menu className="h-5 w-5" />
          Menu
        </button>
      </div>
    </nav>
  );
}
