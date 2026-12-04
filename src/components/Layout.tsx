import AvisoFinanceiro from "./AvisoFinanceiro";
import Topbar from "./Topbar";
import BottomNav from "./BottomNav";
import DesktopSidebar from "./DesktopSidebar";
import { useAuth } from "@/contexts/AuthContext";
import { ReactNode, useState } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  const { role, loading, bloqueioParcial } = useAuth();
  const isAdmin = role === "admin";
  const [menuAberto, setMenuAberto] = useState(false);

  // Barra inferior só para a locadora sem bloqueio parcial (com bloqueio,
  // ela acessa só Aluguéis e Devolução pelo menu).
  const mostrarBarraInferior = !isAdmin && !bloqueioParcial;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {isAdmin && (
        <div className="fixed left-0 right-0 top-0 z-[60] h-[2px] bg-gradient-to-r from-primary via-accent to-primary opacity-80" />
      )}

      <Topbar mobileOpen={menuAberto} onMobileOpenChange={setMenuAberto} />

      <DesktopSidebar />

      <AvisoFinanceiro />

      <main
        className={`min-h-screen px-4 pt-20 md:px-6 lg:pl-[17rem] lg:pr-8 lg:pt-28 ${
          mostrarBarraInferior ? "pb-28 lg:pb-6" : "pb-6"
        }`}
      >
        <div className="mx-auto w-full max-w-7xl">{children}</div>
      </main>

      {mostrarBarraInferior && (
        <BottomNav
          menuAberto={menuAberto}
          onAbrirMenu={() => setMenuAberto((v) => !v)}
        />
      )}
    </div>
  );
}
