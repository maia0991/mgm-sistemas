import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  formatCurrency,
  formatDate,
  situacaoLabel,
  situacaoColor,
  calcularDiasCobrados,
  somarDiasISO,
  calcularValorPeriodoCalendario,
} from "@/lib/calculos";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Search, CheckCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

type TipoCobranca = "diaria" | "mensal";

type DiaNaoCobradoItem = {
  id: string;
  data: string | null;
  tipo?: string | null;
  ativo?: boolean | null;
};

type ClienteResumo = {
  id: string;
  nome_completo: string | null;
};

type EquipamentoResumo = {
  id: string;
  nome?: string | null;
  valor_diaria?: number | string | null;
};

type ItemLocacaoComData = {
  id?: string;
  equipamento_id: string;
  quantidade_locada: number | string;
  valor_diaria_fechado: number | string | null;
  tipo_cobranca?: TipoCobranca | string | null;
  data_inicio_cobranca?: string | null;
  equipamentos?: EquipamentoResumo | null;
};

type LocacaoComClienteItem = {
  id: string;
  numero_contrato: number | string | null;
  situacao: string | null;
  data_inicio: string;
  data_previsao_entrega: string;
  data_devolucao_real?: string | null;
  taxa_entrega?: number | string | null;
  valor_desconto?: number | string | null;
  valor_total_pago?: number | string | null;
  valor_total_final?: number | string | null;
  valor_avaria?: number | string | null;
  locadora_id?: string | null;
  cobrar_domingo: boolean | null;
  clientes: ClienteResumo | null;
  itens_locacao: ItemLocacaoComData[];
};

function normalizarTipo(tipo?: string | null): TipoCobranca {
  if (tipo === "mensal") return "mensal";
  return "diaria";
}

function isDataDepois(dataA: string, dataB: string) {
  return new Date(dataA + "T12:00:00").getTime() > new Date(dataB + "T12:00:00").getTime();
}

function calcularValorLocacaoPorItens(
  locacao: LocacaoComClienteItem,
  dataFinal: string,
  feriados: DiaNaoCobradoItem[]
) {
  const itens = locacao.itens_locacao || [];
  const dataVencimento = locacao.data_previsao_entrega;
  const valorContratoFechado = Number(locacao.valor_total_final || 0);

  const temItemMensal = itens.some(
    (item) => normalizarTipo(item.tipo_cobranca) === "mensal"
  );

  if (temItemMensal) {
    const valorBaseContrato =
      valorContratoFechado -
      Number(locacao.taxa_entrega || 0) +
      Number(locacao.valor_desconto || 0);

    if (!dataVencimento || !isDataDepois(dataFinal, dataVencimento)) {
      return {
        subtotalItens: valorBaseContrato,
        diasExtras: 0,
        valorExtras: 0,
      };
    }

    const valorExtras = itens.reduce((soma, item) => {
      const tipo = normalizarTipo(item.tipo_cobranca);

      if (tipo !== "mensal") return soma;

      const diasExtras = calcularDiasCobrados(
        new Date(somarDiasISO(dataVencimento, 1) + "T12:00:00"),
        new Date(dataFinal + "T12:00:00"),
        feriados as never,
        !!locacao.cobrar_domingo
      );

      return (
        soma +
        Number(item.quantidade_locada || 0) *
          Number(item.equipamentos?.valor_diaria || 0) *
          diasExtras
      );
    }, 0);

    const diasExtras = calcularDiasCobrados(
      new Date(somarDiasISO(dataVencimento, 1) + "T12:00:00"),
      new Date(dataFinal + "T12:00:00"),
      feriados as never,
      !!locacao.cobrar_domingo
    );

    return {
      subtotalItens: valorBaseContrato + valorExtras,
      diasExtras,
      valorExtras,
    };
  }

  const subtotalItens = itens.reduce((soma, item) => {
    const inicio = item.data_inicio_cobranca || locacao.data_inicio;

    const dias = calcularDiasCobrados(
      new Date(inicio + "T12:00:00"),
      new Date(dataFinal + "T12:00:00"),
      feriados as never,
      !!locacao.cobrar_domingo
    );

    return (
      soma +
      Number(item.quantidade_locada || 0) *
        Number(item.valor_diaria_fechado || 0) *
        dias
    );
  }, 0);

  return {
    subtotalItens,
    diasExtras: 0,
    valorExtras: 0,
  };
}

function valorItemAte(
  item: ItemLocacaoComData,
  quantidade: number,
  inicioPadrao: string,
  fim: string,
  feriados: DiaNaoCobradoItem[],
  cobrarDomingo: boolean
) {
  const inicio = item.data_inicio_cobranca || inicioPadrao;
  const valor = Number(item.valor_diaria_fechado || 0);
  if (normalizarTipo(item.tipo_cobranca) === "mensal") {
    return calcularValorPeriodoCalendario({
      tipo: "mensal",
      quantidade,
      valorPeriodo: valor,
      valorDiariaExtra: Number(item.equipamentos?.valor_diaria || 0),
      inicio,
      fim,
      feriados: feriados as never,
      cobrarDomingo,
    }).total;
  }
  const dias = calcularDiasCobrados(
    new Date(inicio + "T12:00:00"),
    new Date(fim + "T12:00:00"),
    feriados as never,
    cobrarDomingo
  );
  return quantidade * valor * dias;
}

export default function DevolucaoPage() {
  const { statusFinanceiro, role } = useAuth();

  const [locacoes, setLocacoes] = useState<LocacaoComClienteItem[]>([]);
  const [feriados, setFeriados] = useState<DiaNaoCobradoItem[]>([]);
  const [search, setSearch] = useState("");
  const [baixaOpen, setBaixaOpen] = useState(false);
  const [selectedLocacao, setSelectedLocacao] =
    useState<LocacaoComClienteItem | null>(null);
  const [dataDevolucao, setDataDevolucao] = useState("");
  const [valorAvaria, setValorAvaria] = useState(0);
  const [descontoBaixa, setDescontoBaixa] = useState(0);
  const [clienteFicouDevendo, setClienteFicouDevendo] = useState(false);
  const [dataVencimentoDebito, setDataVencimentoDebito] = useState("");
  const [observacaoDebito, setObservacaoDebito] = useState("");
  // Devolução parcial: quantas peças de cada item o cliente está devolvendo.
  const [modoParcial, setModoParcial] = useState(false);
  const [qtdDevolver, setQtdDevolver] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const mostrarAvisoFinanceiro =
    role !== "admin" &&
    (statusFinanceiro === "expired" || statusFinanceiro === "blocked");

  useEffect(() => {
    void fetchData();
  }, []);

  async function fetchData() {
    try {
      setLoading(true);

      const [l, f] = await Promise.all([
        supabase
          .from("locacoes")
          .select(
            `
            *,
            clientes(*),
            itens_locacao(
              *,
              equipamentos(
                id,
                nome,
                valor_diaria
              )
            )
          `
          )
          .eq("situacao", "ativo")
          .order("data_previsao_entrega", { ascending: true }),
        supabase
          .from("dias_nao_cobrados")
          .select("*")
          .eq("ativo", true),
      ]);

      if (l.error) {
        console.error("Erro ao buscar locações:", l.error);
        toast.error("Erro ao carregar locações");
        return;
      }

      if (f.error) {
        console.error("Erro ao buscar feriados:", f.error);
        toast.error("Erro ao carregar feriados");
        return;
      }

      setLocacoes((l.data as unknown as LocacaoComClienteItem[]) || []);
      setFeriados((f.data as unknown as DiaNaoCobradoItem[]) || []);
    } catch (error) {
      console.error("Erro inesperado ao carregar devoluções:", error);
      toast.error("Erro inesperado ao carregar devoluções");
    } finally {
      setLoading(false);
    }
  }

  function openBaixa(loc: LocacaoComClienteItem) {
    if (mostrarAvisoFinanceiro) {
      toast.warning(
        "Seu plano está vencido, mas devoluções continuam liberadas."
      );
    }

    setSelectedLocacao(loc);
    setDataDevolucao("");
    setValorAvaria(0);
    setDescontoBaixa(0);
    setClienteFicouDevendo(false);
    setDataVencimentoDebito("");
    setObservacaoDebito("");
    setModoParcial(false);
    setQtdDevolver({});
    setBaixaOpen(true);
  }

  const baixaPreview = useMemo(() => {
    if (!selectedLocacao || !dataDevolucao) return null;

    const diasReais = calcularDiasCobrados(
      new Date(selectedLocacao.data_inicio + "T12:00:00"),
      new Date(dataDevolucao + "T12:00:00"),
      feriados as never,
      !!selectedLocacao.cobrar_domingo
    );

    const resultadoItens = calcularValorLocacaoPorItens(
      selectedLocacao,
      dataDevolucao,
      feriados
    );

    const subtotalItens = resultadoItens.subtotalItens;

    const valorCalculado =
      subtotalItens +
      Number(selectedLocacao.taxa_entrega || 0) -
      Number(selectedLocacao.valor_desconto || 0) +
      valorAvaria -
      descontoBaixa;

    const entrada = Number(selectedLocacao.valor_total_pago || 0);
    const saldo = valorCalculado - entrada;

    return {
      diasReais,
      diasExtras: resultadoItens.diasExtras,
      valorExtras: resultadoItens.valorExtras,
      valorCalculado,
      entrada,
      saldo,
    };
  }, [
    selectedLocacao,
    dataDevolucao,
    feriados,
    valorAvaria,
    descontoBaixa,
  ]);

  const parcialPreview = useMemo(() => {
    if (!modoParcial || !selectedLocacao || !dataDevolucao) return null;
    const cobrarDomingo = !!selectedLocacao.cobrar_domingo;
    let pecasDevolvidas = 0;
    let valorPecas = 0;
    let novoTotalOriginal = 0;

    for (const item of selectedLocacao.itens_locacao || []) {
      const total = Number(item.quantidade_locada || 0);
      const devolver = Math.min(total, Math.max(0, Number(qtdDevolver[item.id || ""] || 0)));
      if (devolver > 0) {
        pecasDevolvidas += devolver;
        valorPecas += valorItemAte(item, devolver, selectedLocacao.data_inicio, dataDevolucao, feriados, cobrarDomingo);
      }
      const restante = total - devolver;
      if (restante > 0) {
        novoTotalOriginal += valorItemAte(
          item,
          restante,
          selectedLocacao.data_inicio,
          selectedLocacao.data_previsao_entrega,
          feriados,
          cobrarDomingo
        );
      }
    }

    const pecasTotais = (selectedLocacao.itens_locacao || []).reduce(
      (a, i) => a + Number(i.quantidade_locada || 0),
      0
    );
    const valorTotal = valorPecas + valorAvaria - descontoBaixa;
    novoTotalOriginal +=
      Number(selectedLocacao.taxa_entrega || 0) -
      Number(selectedLocacao.valor_desconto || 0);

    return {
      pecasDevolvidas,
      pecasRestantes: pecasTotais - pecasDevolvidas,
      valorPecas,
      valorTotal,
      novoTotalOriginal,
    };
  }, [modoParcial, selectedLocacao, dataDevolucao, qtdDevolver, feriados, valorAvaria, descontoBaixa]);

  async function handleDevolucaoParcial() {
    if (!selectedLocacao || !parcialPreview) {
      toast.error("Preencha a data de devolução");
      return;
    }
    if (parcialPreview.pecasDevolvidas <= 0) {
      toast.error("Informe quantas peças o cliente está devolvendo");
      return;
    }
    if (parcialPreview.pecasRestantes <= 0) {
      toast.error("Todas as peças foram devolvidas: use a devolução completa");
      return;
    }
    if (clienteFicouDevendo && !dataVencimentoDebito) {
      toast.error("Informe a data de vencimento do débito.");
      return;
    }

    try {
      setSaving(true);
      const itens = (selectedLocacao.itens_locacao || [])
        .map((i) => ({ item_id: i.id, quantidade: Number(qtdDevolver[i.id || ""] || 0) }))
        .filter((i) => i.item_id && i.quantidade > 0);

      // registrar_devolucao_parcial ainda não está nos tipos gerados do Supabase.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.rpc as any)("registrar_devolucao_parcial", {
        p_locacao_id: selectedLocacao.id,
        p_itens: itens,
        p_data_devolucao: dataDevolucao,
        p_valor_avaria: valorAvaria,
        p_valor_total: parcialPreview.valorTotal,
        p_valor_pago: clienteFicouDevendo ? 0 : parcialPreview.valorTotal,
        p_novo_total_original: parcialPreview.novoTotalOriginal,
        p_conta_receber:
          clienteFicouDevendo && parcialPreview.valorTotal > 0
            ? {
                cliente_nome: selectedLocacao.clientes?.nome_completo || null,
                valor: parcialPreview.valorTotal,
                data_vencimento: dataVencimentoDebito,
                observacao: observacaoDebito.trim() || null,
              }
            : null,
      });

      if (error) {
        console.error("Erro na devolução parcial:", error);
        toast.error(error.message || "Erro ao registrar devolução parcial");
        return;
      }

      toast.success(
        `Devolução parcial registrada (#${data?.numero_contrato_parcial}). ${data?.pecas_restantes} peça(s) continuam alugadas.`
      );
      setBaixaOpen(false);
      setSelectedLocacao(null);
      setClienteFicouDevendo(false);
      setModoParcial(false);
      setQtdDevolver({});
      await fetchData();
    } catch (error) {
      console.error(error);
      toast.error("Erro inesperado na devolução parcial");
    } finally {
      setSaving(false);
    }
  }

  async function handleBaixa() {
    if (modoParcial) {
      await handleDevolucaoParcial();
      return;
    }

    if (!selectedLocacao || !dataDevolucao || !baixaPreview) {
      toast.error("Preencha a data de devolução");
      return;
    }

    if (clienteFicouDevendo) {
      if (baixaPreview.saldo <= 0) {
        toast.error("Não existe saldo em aberto para lançar no contas a receber.");
        return;
      }

      if (!dataVencimentoDebito) {
        toast.error("Informe a data de vencimento do débito.");
        return;
      }
    }

    try {
      setSaving(true);

      const valorPagoFinal = clienteFicouDevendo
        ? Number(selectedLocacao.valor_total_pago || 0)
        : baixaPreview.valorCalculado;

      // Tudo numa operação só no banco: finaliza a locação, lança a conta a
      // receber (se o cliente ficou devendo) e devolve as peças ao estoque.
      // Se algo falhar, nada é gravado — e não depende da tela ficar aberta.
      const contaReceber =
        clienteFicouDevendo && baixaPreview.saldo > 0
          ? {
              descricao: `Débito da locação #${selectedLocacao.numero_contrato}`,
              cliente_nome: selectedLocacao.clientes?.nome_completo || null,
              categoria: "Locação",
              valor: baixaPreview.saldo,
              data_vencimento: dataVencimentoDebito,
              observacao:
                observacaoDebito.trim() ||
                `Saldo em aberto da locação #${selectedLocacao.numero_contrato}`,
            }
          : null;

      // registrar_devolucao ainda não está nos tipos gerados do Supabase.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: devolucaoError } = await (supabase.rpc as any)(
        "registrar_devolucao",
        {
          p_locacao_id: selectedLocacao.id,
          p_data_devolucao: dataDevolucao,
          p_valor_avaria: valorAvaria,
          p_valor_total_final: baixaPreview.valorCalculado,
          p_valor_total_pago: valorPagoFinal,
          p_conta_receber: contaReceber,
        }
      );

      if (devolucaoError) {
        console.error("Erro ao registrar devolução:", devolucaoError);
        toast.error(
          devolucaoError.message?.includes("já finalizada")
            ? "Esta locação já foi finalizada."
            : "Erro ao registrar devolução"
        );
        return;
      }

      toast.success(
        clienteFicouDevendo
          ? "Devolução registrada e conta a receber criada!"
          : "Devolução registrada com pagamento confirmado!"
      );

      setBaixaOpen(false);
      setSelectedLocacao(null);
      setClienteFicouDevendo(false);
      setDataVencimentoDebito("");
      setObservacaoDebito("");
      await fetchData();
    } catch (error) {
      console.error("Erro inesperado ao registrar devolução:", error);
      toast.error("Erro inesperado ao registrar devolução");
    } finally {
      setSaving(false);
    }
  }

  const filtered = locacoes.filter(
    (l) =>
      (l.clientes?.nome_completo || "")
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      String(l.numero_contrato || "").includes(search)
  );

  return (
    <Layout>
      <div className="animate-fade-in space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Devolução</h1>
          <p className="text-muted-foreground">Dê baixa nos aluguéis ativos</p>
        </div>

        {mostrarAvisoFinanceiro && (
          <div className="rounded-[30px] border border-yellow-500/30 bg-yellow-500/10 p-4">
            <p className="text-sm font-medium text-yellow-400">
              Seu plano está vencido ou bloqueado. Novas ações estão restritas,
              mas devoluções continuam liberadas.
            </p>
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-4 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            className="rounded-[30px] pl-10"
            placeholder="Buscar por cliente ou contrato..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="space-y-3">
          {loading ? (
            <p className="py-8 text-center text-muted-foreground">
              Carregando...
            </p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              Nenhum aluguel ativo para devolução.
            </p>
          ) : (
            filtered.map((l) => (
              <div
                key={l.id}
                className="rounded-[30px] border border-border bg-card p-5 transition-all hover:border-primary/30"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <p className="font-semibold text-foreground">
                        #{l.numero_contrato}
                      </p>
                      <Badge className={situacaoColor(l.situacao || "")}>
                        {situacaoLabel(l.situacao || "")}
                      </Badge>
                    </div>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {l.clientes?.nome_completo}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {formatDate(l.data_inicio)} →{" "}
                      {formatDate(l.data_previsao_entrega)} |{" "}
                      {formatCurrency(Number(l.valor_total_final || 0))}
                      {Number(l.valor_total_pago || 0) > 0 && (
                        <span className="text-success">
                          {" "}
                          (Entrada:{" "}
                          {formatCurrency(Number(l.valor_total_pago || 0))})
                        </span>
                      )}
                    </p>
                  </div>

                  <Button
                    className="gap-2 rounded-[30px]"
                    onClick={() => openBaixa(l)}
                  >
                    <CheckCircle className="h-4 w-4" />
                    Dar Baixa
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        <Dialog open={baixaOpen} onOpenChange={setBaixaOpen}>
          <DialogContent className="max-h-[90vh] overflow-auto rounded-[30px] border-border bg-card sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-foreground">
                Registrar Devolução
              </DialogTitle>
            </DialogHeader>

            {selectedLocacao && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-secondary p-4">
                  <p className="font-medium text-foreground">
                    Contrato #{selectedLocacao.numero_contrato}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Cliente: {selectedLocacao.clientes?.nome_completo}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Início: {formatDate(selectedLocacao.data_inicio)} •
                    Previsão: {formatDate(selectedLocacao.data_previsao_entrega)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-1">
                  {[
                    { parcial: false, rotulo: "Devolução completa" },
                    { parcial: true, rotulo: "Devolução parcial" },
                  ].map((op) => (
                    <button
                      key={op.rotulo}
                      type="button"
                      onClick={() => {
                        setModoParcial(op.parcial);
                        setClienteFicouDevendo(false);
                      }}
                      className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                        modoParcial === op.parcial
                          ? "bg-background text-foreground shadow"
                          : "text-muted-foreground"
                      }`}
                    >
                      {op.rotulo}
                    </button>
                  ))}
                </div>

                {modoParcial && (
                  <div className="space-y-2 rounded-2xl border border-border p-3">
                    <p className="text-sm font-medium text-foreground">
                      Quantas peças o cliente está devolvendo?
                    </p>
                    {(selectedLocacao.itens_locacao || []).map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm text-foreground">
                            {item.equipamentos?.nome || "Equipamento"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Alugadas: {item.quantidade_locada}
                          </p>
                        </div>
                        <Input
                          className="w-24 rounded-[30px] text-center"
                          type="number"
                          min={0}
                          max={Number(item.quantidade_locada || 0)}
                          value={qtdDevolver[item.id || ""] ?? ""}
                          placeholder="0"
                          aria-label={`Devolver ${item.equipamentos?.nome || "item"}`}
                          onChange={(e) =>
                            setQtdDevolver((prev) => ({
                              ...prev,
                              [item.id || ""]: Math.min(
                                Number(item.quantidade_locada || 0),
                                Math.max(0, parseInt(e.target.value) || 0)
                              ),
                            }))
                          }
                        />
                      </div>
                    ))}
                    <p className="text-xs text-muted-foreground">
                      As peças devolvidas são cobradas até a data da devolução e
                      viram um contrato finalizado. O restante continua alugado.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="text-foreground">Data da devolução</Label>
                  <Input
                    className="rounded-[30px]"
                    type="date"
                    value={dataDevolucao}
                    onChange={(e) => setDataDevolucao(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-foreground">Valor de avaria</Label>
                  <Input
                    className="rounded-[30px]"
                    type="number"
                    step="0.01"
                    value={valorAvaria}
                    onChange={(e) =>
                      setValorAvaria(parseFloat(e.target.value) || 0)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-foreground">Desconto</Label>
                  <Input
                    className="rounded-[30px]"
                    type="number"
                    step="0.01"
                    value={descontoBaixa}
                    onChange={(e) =>
                      setDescontoBaixa(parseFloat(e.target.value) || 0)
                    }
                  />
                </div>

                {modoParcial && parcialPreview && (
                  <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary/5 p-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Peças devolvidas</span>
                      <span className="font-medium text-foreground">{parcialPreview.pecasDevolvidas}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Continuam alugadas</span>
                      <span className="font-medium text-foreground">{parcialPreview.pecasRestantes}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Valor das peças devolvidas</span>
                      <span className="font-medium text-foreground">{formatCurrency(parcialPreview.valorPecas)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 text-sm">
                      <span className="font-medium text-foreground">A pagar agora</span>
                      <span className="font-bold text-primary">{formatCurrency(parcialPreview.valorTotal)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      A entrada já paga continua no contrato original.
                    </p>
                  </div>
                )}

                {!modoParcial && baixaPreview && (
                  <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary/5 p-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Dias totais
                      </span>
                      <span className="font-medium text-foreground">
                        {baixaPreview.diasReais}
                      </span>
                    </div>

                    {baixaPreview.diasExtras > 0 && (
                      <>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">
                            Diárias extras após vencimento
                          </span>
                          <span className="font-medium text-foreground">
                            {baixaPreview.diasExtras}
                          </span>
                        </div>

                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">
                            Valor das diárias extras
                          </span>
                          <span className="font-medium text-foreground">
                            {formatCurrency(baixaPreview.valorExtras)}
                          </span>
                        </div>
                      </>
                    )}

                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Valor calculado
                      </span>
                      <span className="font-medium text-foreground">
                        {formatCurrency(baixaPreview.valorCalculado)}
                      </span>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Entrada</span>
                      <span className="font-medium text-success">
                        {formatCurrency(baixaPreview.entrada)}
                      </span>
                    </div>

                    <div className="flex justify-between border-t border-border pt-2 text-sm">
                      <span className="font-medium text-foreground">Saldo</span>
                      <span className="font-bold text-primary">
                        {formatCurrency(baixaPreview.saldo)}
                      </span>
                    </div>
                  </div>
                )}

                {((!modoParcial && baixaPreview && baixaPreview.saldo > 0) ||
                  (modoParcial && parcialPreview && parcialPreview.valorTotal > 0)) && (
                  <div className="space-y-4 rounded-2xl border border-border bg-secondary p-4">
                    <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={clienteFicouDevendo}
                        onChange={(e) =>
                          setClienteFicouDevendo(e.target.checked)
                        }
                      />
                      Cliente ficou devendo e quero lançar em Contas a Receber
                    </label>

                    {clienteFicouDevendo && (
                      <>
                        <div className="space-y-2">
                          <Label className="text-foreground">
                            Valor que irá para contas a receber
                          </Label>
                          <Input
                            className="rounded-[30px]"
                            value={formatCurrency(
                              modoParcial
                                ? parcialPreview?.valorTotal || 0
                                : baixaPreview?.saldo || 0
                            )}
                            disabled
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-foreground">
                            Data de vencimento do débito
                          </Label>
                          <Input
                            className="rounded-[30px]"
                            type="date"
                            value={dataVencimentoDebito}
                            onChange={(e) =>
                              setDataVencimentoDebito(e.target.value)
                            }
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-foreground">Observação</Label>
                          <Input
                            className="rounded-[30px]"
                            placeholder="Opcional"
                            value={observacaoDebito}
                            onChange={(e) =>
                              setObservacaoDebito(e.target.value)
                            }
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    className="rounded-[30px]"
                    onClick={() => setBaixaOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    className="rounded-[30px]"
                    onClick={handleBaixa}
                    disabled={saving}
                  >
                    {saving ? "Salvando..." : "Confirmar Baixa"}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}