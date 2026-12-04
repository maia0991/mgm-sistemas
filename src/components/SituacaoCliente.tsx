import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency, formatDate, situacaoLabel } from "@/lib/calculos";
import { Button } from "@/components/ui/button";
import { AlertTriangle, X } from "lucide-react";

// contas_receber ainda não está nos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

type LocacaoCliente = {
  id: string;
  numero_contrato: number | null;
  situacao: string | null;
  data_inicio: string | null;
  data_previsao_entrega: string | null;
  data_devolucao_real: string | null;
  valor_total_final: number | string | null;
  valor_total_pago: number | string | null;
};

type ContaCliente = {
  id: string;
  descricao: string | null;
  valor: number | string | null;
  data_vencimento: string | null;
};

export type SituacaoCliente = {
  locacoes: LocacaoCliente[];
  atrasadas: LocacaoCliente[];
  contasPendentes: ContaCliente[];
  totalContasPendentes: number;
  totalAlugado: number;
  totalPago: number;
};

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function buscarSituacaoCliente(
  clienteId: string,
  clienteNome: string | null | undefined
): Promise<SituacaoCliente> {
  const [l, c] = await Promise.all([
    supabase
      .from("locacoes")
      .select(
        "id, numero_contrato, situacao, data_inicio, data_previsao_entrega, data_devolucao_real, valor_total_final, valor_total_pago"
      )
      .eq("cliente_id", clienteId)
      .order("data_inicio", { ascending: false }),
    clienteNome
      ? db
          .from("contas_receber")
          .select("id, descricao, valor, data_vencimento")
          .eq("cliente_nome", clienteNome)
          .eq("status", "pendente")
      : Promise.resolve({ data: [] }),
  ]);

  const locacoes = ((l.data as LocacaoCliente[]) || []).filter(Boolean);
  const contasPendentes = ((c.data as ContaCliente[]) || []).filter(Boolean);
  const hoje = hojeISO();

  return {
    locacoes,
    atrasadas: locacoes.filter(
      (x) => x.situacao === "ativo" && !!x.data_previsao_entrega && x.data_previsao_entrega < hoje
    ),
    contasPendentes,
    totalContasPendentes: contasPendentes.reduce((a, x) => a + Number(x.valor || 0), 0),
    totalAlugado: locacoes
      .filter((x) => x.situacao !== "cancelado")
      .reduce((a, x) => a + Number(x.valor_total_final || 0), 0),
    totalPago: locacoes.reduce((a, x) => a + Number(x.valor_total_pago || 0), 0),
  };
}

/** Aviso mostrado ao escolher um cliente que deve ou tem locação atrasada. */
export function AlertaClienteDevedor({
  clienteId,
  clienteNome,
}: {
  clienteId: string;
  clienteNome: string | null | undefined;
}) {
  const [sit, setSit] = useState<SituacaoCliente | null>(null);

  useEffect(() => {
    let ativo = true;
    setSit(null);
    if (!clienteId) return;
    void buscarSituacaoCliente(clienteId, clienteNome).then((s) => {
      if (ativo) setSit(s);
    });
    return () => {
      ativo = false;
    };
  }, [clienteId, clienteNome]);

  if (!sit || (sit.totalContasPendentes <= 0 && sit.atrasadas.length === 0)) return null;

  return (
    <div className="flex gap-3 rounded-2xl border border-yellow-500/40 bg-yellow-500/10 p-4 text-sm">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-yellow-600" />
      <div className="space-y-1 text-foreground">
        <p className="font-semibold">Atenção com este cliente</p>
        {sit.totalContasPendentes > 0 && (
          <p>
            Deve <strong>{formatCurrency(sit.totalContasPendentes)}</strong> em
            contas a receber ({sit.contasPendentes.length} em aberto).
          </p>
        )}
        {sit.atrasadas.length > 0 && (
          <p>
            Tem <strong>{sit.atrasadas.length}</strong> locação(ões) atrasada(s):{" "}
            {sit.atrasadas.map((a) => `#${a.numero_contrato}`).join(", ")}.
          </p>
        )}
      </div>
    </div>
  );
}

/** Janela com o histórico do cliente: locações, o que pagou e o que deve. */
export function HistoricoClienteDialog({
  cliente,
  onClose,
}: {
  cliente: { id: string; nome_completo: string | null };
  onClose: () => void;
}) {
  const [sit, setSit] = useState<SituacaoCliente | null>(null);

  useEffect(() => {
    void buscarSituacaoCliente(cliente.id, cliente.nome_completo).then(setSit);
  }, [cliente.id, cliente.nome_completo]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-2xl bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border p-5">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold">{cliente.nome_completo}</h2>
            <p className="text-sm text-muted-foreground">Histórico do cliente</p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {!sit ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Resumo titulo="Locações" valor={String(sit.locacoes.length)} />
                <Resumo titulo="Total alugado" valor={formatCurrency(sit.totalAlugado)} />
                <Resumo titulo="Total pago" valor={formatCurrency(sit.totalPago)} />
                <Resumo
                  titulo="Em aberto"
                  valor={formatCurrency(sit.totalContasPendentes)}
                  alerta={sit.totalContasPendentes > 0}
                />
              </div>

              {sit.atrasadas.length > 0 && (
                <p className="rounded-xl bg-red-500/10 p-3 text-sm font-medium text-red-600">
                  {sit.atrasadas.length} locação(ões) atrasada(s):{" "}
                  {sit.atrasadas.map((a) => `#${a.numero_contrato}`).join(", ")}
                </p>
              )}

              {sit.contasPendentes.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-semibold">Contas a receber em aberto</p>
                  <div className="space-y-2">
                    {sit.contasPendentes.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
                        <div className="min-w-0">
                          <p className="truncate">{c.descricao}</p>
                          <p className="text-xs text-muted-foreground">Vence {formatDate(c.data_vencimento || "")}</p>
                        </div>
                        <p className="font-semibold">{formatCurrency(Number(c.valor || 0))}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 text-sm font-semibold">Locações</p>
                {sit.locacoes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma locação ainda.</p>
                ) : (
                  <div className="space-y-2">
                    {sit.locacoes.map((l) => (
                      <div key={l.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium">
                            #{l.numero_contrato} · {situacaoLabel(l.situacao || "")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(l.data_inicio || "")} →{" "}
                            {formatDate(l.data_devolucao_real || l.data_previsao_entrega || "")}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{formatCurrency(Number(l.valor_total_final || 0))}</p>
                          <p className="text-xs text-green-600">
                            Pago {formatCurrency(Number(l.valor_total_pago || 0))}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Resumo({ titulo, valor, alerta = false }: { titulo: string; valor: string; alerta?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${alerta ? "border-red-500/30 bg-red-500/5" : "border-border"}`}>
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-1 whitespace-nowrap font-bold ${alerta ? "text-red-600" : "text-foreground"}`}>{valor}</p>
    </div>
  );
}
