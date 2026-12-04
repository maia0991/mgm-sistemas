import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { AlertTriangle, XCircle, ShieldAlert, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";

type FaturaPendente = {
  id: string;
  valor: number | string | null;
  data_vencimento: string | null;
  qr_code: string | null;
};

function formatarValor(valor: number | string | null) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarData(data: string | null) {
  return data ? data.split("-").reverse().join("/") : "";
}

export default function AvisoFinanceiro() {
  const { statusFinanceiro, diasParaVencimento, role, locadoraId } = useAuth();
  const [fechadoAgora, setFechadoAgora] = useState(false);
  const [fatura, setFatura] = useState<FaturaPendente | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Fatura pendente com Pix já gerado (pela cobrança automática ou pelo admin).
  useEffect(() => {
    if (role === "admin" || !locadoraId) return;

    // cobrancas_locadoras ainda não está nos tipos gerados do Supabase.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    void (supabase as any)
      .from("cobrancas_locadoras")
      .select("id, valor, data_vencimento, qr_code")
      .eq("locadora_id", locadoraId)
      .eq("status", "pendente")
      .not("qr_code", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }: { data: unknown; error: unknown }) => {
        if (error) {
          console.error("Erro ao buscar fatura pendente:", error);
          return;
        }
        setFatura((data as FaturaPendente) ?? null);
      });
  }, [role, locadoraId]);

  if (role === "admin") return null;

  // Na própria tela de faturas o aviso não cobre a página (precisa pagar).
  if (location.pathname.startsWith("/minhas-faturas")) return null;

  const temAviso =
    (!!statusFinanceiro && statusFinanceiro !== "ok") || !!fatura;
  if (!temAviso) return null;

  const podeFechar = statusFinanceiro !== "expired" && statusFinanceiro !== "blocked";
  // Depois de fechado, o aviso não volta ao trocar de tela: só no dia seguinte
  // ou se a situação mudar (nova fatura, vencido...).
  const hojeChave = new Date().toISOString().slice(0, 10);
  const chaveFechado = `mgm_aviso_fechado_${statusFinanceiro ?? "ok"}_${fatura?.id ?? ""}_${hojeChave}`;
  let fechado = fechadoAgora;
  try {
    fechado = fechado || sessionStorage.getItem(chaveFechado) === "1";
  } catch {
    // navegador sem armazenamento: vale só o estado da tela
  }
  const setFechado = (v: boolean) => {
    setFechadoAgora(v);
    try {
      if (v) sessionStorage.setItem(chaveFechado, "1");
    } catch {
      // ignora
    }
  };

  if (fechado && podeFechar) return null;

  const bloqueado = statusFinanceiro === "blocked";
  const vencido = statusFinanceiro === "expired";
  const mostrarFatura = !!fatura && !bloqueado;

  const titulo = bloqueado
    ? "Acesso bloqueado"
    : vencido
    ? "Plano vencido"
    : mostrarFatura
    ? "Sua fatura já está disponível"
    : "Atenção ao vencimento";

  let mensagem: string;
  if (bloqueado) {
    mensagem =
      "Sua locadora está bloqueada. Entre em contato com a MGM Sistemas para liberar o acesso.";
  } else if (mostrarFatura) {
    const valor = formatarValor(fatura!.valor);
    const venc = formatarData(fatura!.data_vencimento);
    mensagem = vencido
      ? `Seu plano está vencido. A fatura de ${valor} já está disponível: o QR Code e o Pix copia e cola estão na aba Minhas Faturas. Assim que o pagamento for aprovado, o sistema libera sozinho.`
      : `A fatura de ${valor}${venc ? ` com vencimento em ${venc}` : ""} já está disponível para pagamento. O QR Code e o Pix copia e cola estão na aba Minhas Faturas.`;
  } else if (vencido) {
    mensagem =
      "Seu plano está vencido. Entre em contato com a MGM Sistemas para regularização.";
  } else {
    mensagem = `Seu plano vence em ${diasParaVencimento ?? 0} dia(s). Regularize para evitar bloqueio do sistema.`;
  }

  const Icone = bloqueado
    ? ShieldAlert
    : vencido
    ? XCircle
    : mostrarFatura
    ? QrCode
    : AlertTriangle;

  const alerta = bloqueado || vencido;
  const classeBorda = alerta ? "border-destructive/30" : "border-yellow-500/30";
  const classeFundo = alerta ? "bg-destructive/10" : "bg-yellow-500/10";
  const classeTexto = alerta ? "text-destructive" : "text-yellow-400";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
      <div
        className={`w-full max-w-lg rounded-[30px] border ${classeBorda} ${classeFundo} bg-card p-8 shadow-2xl`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`rounded-2xl p-3 ${classeFundo}`}>
              <Icone className={`h-6 w-6 ${classeTexto}`} />
            </div>

            <div>
              <h2 className={`text-xl font-bold ${classeTexto}`}>{titulo}</h2>
              <p className="text-sm text-muted-foreground">
                Aviso financeiro da sua locadora
              </p>
            </div>
          </div>

          {podeFechar && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setFechado(true)}
            >
              <XCircle className="h-5 w-5" />
            </Button>
          )}
        </div>

        <div className="space-y-4">
          <p className="text-base text-foreground">{mensagem}</p>

          <div className="rounded-2xl border border-border bg-background/50 p-4">
            <p className="text-sm text-muted-foreground">
              Em caso de dúvidas, entre em contato com a equipe da MGM Sistemas.
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {podeFechar && (
              <Button
                type="button"
                variant={mostrarFatura ? "outline" : "default"}
                onClick={() => setFechado(true)}
              >
                {mostrarFatura ? "Depois" : "Entendi"}
              </Button>
            )}

            {mostrarFatura && (
              <Button type="button" onClick={() => navigate("/minhas-faturas")}>
                <QrCode className="mr-2 h-4 w-4" />
                Ver QR Code e pagar
              </Button>
            )}

            {!podeFechar && !mostrarFatura && (
              <Button type="button" disabled>
                Regularização necessária
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
