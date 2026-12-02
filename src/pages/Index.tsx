import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency, formatDate } from "@/lib/calculos";
import Layout from "@/components/Layout";
import {
  DollarSign,
  FileText,
  TruckIcon,
  ArrowDownToLine,
} from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

type ClienteResumo = {
  nome_completo?: string | null;
  whatsapp?: string | null;
};

type ItemLocacaoResumo = {
  id: string;
  quantidade_locada?: number | string | null;
};

type LocacaoDashboardItem = {
  id: string;
  numero_contrato?: number | string | null;
  situacao?: string | null;
  data_inicio?: string | null;
  data_previsao_entrega?: string | null;
  valor_total_final?: number | string | null;
  valor_total_pago?: number | string | null;
  clientes?: ClienteResumo | null;
  itens_locacao?: ItemLocacaoResumo[] | null;
};

type EquipamentoDashboardItem = {
  id: string;
  nome?: string | null;
  quantidade_disponivel?: number | string | null;
  ativo?: boolean | null;
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { locadoraId } = useAuth();

  const [empresa, setEmpresa] = useState<{
    nome_empresa?: string | null;
    chave_pix?: string | null;
  } | null>(null);

  const [locacoes, setLocacoes] = useState<LocacaoDashboardItem[]>([]);
  const [equipamentos, setEquipamentos] = useState<EquipamentoDashboardItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchData();
  }, []);

  // Nome da locadora e chave Pix para as mensagens de cobrança.
  useEffect(() => {
    if (!locadoraId) return;
    void supabase
      .from("perfil_empresa")
      .select("nome_empresa, chave_pix")
      .eq("locadora_id", locadoraId)
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          console.error("Erro ao carregar perfil da empresa:", error);
          return;
        }
        setEmpresa(data ?? null);
      });
  }, [locadoraId]);

  async function fetchData() {
    try {
      setLoading(true);

      const [locacoesRes, equipamentosRes] = await Promise.all([
        supabase
          .from("locacoes")
          .select("*, clientes(*), itens_locacao(*)")
          .order("created_at", { ascending: false }),
        supabase
          .from("equipamentos")
          .select("*")
          .eq("ativo", true)
          .order("nome"),
      ]);

      if (locacoesRes.error) {
        console.error("Erro ao carregar dashboard:", locacoesRes.error);
        toast.error("Erro ao carregar dashboard");
        return;
      }

      if (equipamentosRes.error) {
        console.error("Erro ao carregar equipamentos:", equipamentosRes.error);
        toast.error("Erro ao carregar equipamentos");
        return;
      }

      setLocacoes(((locacoesRes.data as LocacaoDashboardItem[]) || []).filter(Boolean));
      setEquipamentos(((equipamentosRes.data as EquipamentoDashboardItem[]) || []).filter(Boolean));
    } catch (error) {
      console.error("Erro inesperado:", error);
      toast.error("Erro inesperado");
    } finally {
      setLoading(false);
    }
  }

  function goToDevolucao() {
    navigate("/devolucao");
  }

  const hoje = format(new Date(), "yyyy-MM-dd");

  const ativas = useMemo(
    () => locacoes.filter((l) => l.situacao === "ativo"),
    [locacoes]
  );

  const faturamento = useMemo(
    () =>
      locacoes
        .filter((l) => l.situacao === "finalizado")
        .reduce((acc, l) => acc + Number(l.valor_total_final || 0), 0),
    [locacoes]
  );

  const saidasHoje = useMemo(
    () => locacoes.filter((l) => l.data_inicio === hoje),
    [locacoes, hoje]
  );

  const retornosHoje = useMemo(
    () => locacoes.filter((l) => l.data_previsao_entrega === hoje),
    [locacoes, hoje]
  );

  const locacoesAvisos = useMemo(
    () =>
      locacoes
        .filter((l) => l.situacao === "ativo")
        .filter(Boolean)
        .slice(0, 8),
    [locacoes]
  );

  function getEstoqueStatus(qtd: number) {
    if (qtd <= 0) {
      return {
        label: "Sem Estoque",
        boxClass: "border-destructive/30 bg-destructive/5",
        textClass: "text-destructive",
        valueClass: "text-destructive",
      };
    }

    if (qtd <= 2) {
      return {
        label: "Estoque Baixo",
        boxClass: "border-yellow-500/30 bg-yellow-500/5",
        textClass: "text-yellow-500",
        valueClass: "text-yellow-500",
      };
    }

    return {
      label: "Disponível",
      boxClass: "border-success/30 bg-success/5",
      textClass: "text-success",
      valueClass: "text-success",
    };
  }

  function getCobrancaStatus(data?: string | null) {
    if (!data) {
      return {
        label: "Em dia",
        buttonClass: "bg-green-600 text-white hover:bg-green-700",
        acao: "Avisar",
      };
    }

    if (data < hoje) {
      return {
        label: "Vencido",
        buttonClass: "bg-red-600 text-white hover:bg-red-700",
        acao: "Cobrar",
      };
    }

    if (data === hoje) {
      return {
        label: "Vencendo hoje",
        buttonClass: "bg-yellow-500 text-white hover:bg-yellow-600",
        acao: "Avisar",
      };
    }

    return {
      label: "Em dia",
      buttonClass: "bg-green-600 text-white hover:bg-green-700",
      acao: "Avisar",
    };
  }

  function gerarLinkWhatsApp(numero: string, mensagem: string) {
    const numeroLimpo = numero.replace(/\D/g, "");

    if (!numeroLimpo || numeroLimpo.length < 10) {
      toast.error("Cliente sem WhatsApp válido cadastrado");
      return null;
    }

    const texto = encodeURIComponent(mensagem);
    return `https://wa.me/55${numeroLimpo}?text=${texto}`;
  }

  function montarMensagem(locacao: LocacaoDashboardItem) {
    const nome = locacao.clientes?.nome_completo || "cliente";
    const contrato = locacao.numero_contrato ?? "-";
    const dataEntrega = locacao.data_previsao_entrega || "";

    if (!dataEntrega) return null;

    const hojeDate = new Date();
    hojeDate.setHours(0, 0, 0, 0);

    const data = new Date(dataEntrega + "T12:00:00");

    const diffDias = Math.floor(
      (data.getTime() - hojeDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    const dataFormatada = formatDate(dataEntrega);
    const nomeLocadora = empresa?.nome_empresa?.trim();
    const prefixo = nomeLocadora ? `*${nomeLocadora}*\n\n` : "";

    // Valor em aberto do contrato (total do contrato menos o que já foi pago).
    const saldo =
      Number(locacao.valor_total_final || 0) -
      Number(locacao.valor_total_pago || 0);
    const chavePix = empresa?.chave_pix?.trim();
    const blocoPagamento =
      saldo > 0.009
        ? `\n\n💰 Valor em aberto do contrato: *${formatCurrency(saldo)}*` +
          (chavePix ? `\nPix para pagamento: *${chavePix}*` : "")
        : "";

    if (diffDias < 0) {
      return `${prefixo}Olá ${nome}, tudo bem?

Verificamos que a locação nº ${contrato} venceu em ${dataFormatada} e ainda consta em aberto.${blocoPagamento}

Pedimos que responda esta mensagem para regularização ou agendamento da devolução.

Estamos à disposição!`;
    }

    if (diffDias === 0) {
      return `${prefixo}Olá ${nome}, tudo bem?

Verificamos que a locação nº ${contrato} vence hoje, ${dataFormatada}.${blocoPagamento}

Caso precise renovar ou agendar a devolução, responda esta mensagem.

Estamos à disposição!`;
    }

    if (diffDias === 1) {
      return `${prefixo}Olá ${nome}, tudo bem?

Passando para lembrar que a locação nº ${contrato} vence amanhã, ${dataFormatada}.

Se precisar renovar ou agendar a devolução, é só responder esta mensagem.

Estamos à disposição!`;
    }

    return null;
  }

  function abrirWhatsApp(locacao: LocacaoDashboardItem) {
    const mensagem = montarMensagem(locacao);

    if (!mensagem) {
      toast.message("Esta locação ainda não precisa de aviso.");
      return;
    }

    const numero = locacao.clientes?.whatsapp || "";
    const link = gerarLinkWhatsApp(numero, mensagem);

    if (!link) return;

    window.open(link, "_blank");
  }

  function getQuantidadePecas(locacao: LocacaoDashboardItem) {
    return (locacao.itens_locacao || []).reduce(
      (acc, item) => acc + Number(item.quantidade_locada || 0),
      0
    );
  }

  return (
    <Layout>
      <div className="animate-fade-in space-y-5 md:space-y-8">
        <div className="relative overflow-hidden rounded-[28px] border border-border bg-gradient-to-br from-primary/20 via-background to-background p-5 md:rounded-[35px] md:p-8">
          <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />

          <div className="relative z-10 flex flex-col gap-4 md:gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="mb-2 hidden text-sm font-semibold uppercase tracking-wider text-primary md:block">
                MGM Sistemas
              </p>

              <h1 className="text-2xl font-black tracking-tight text-foreground md:text-4xl">
                Painel de Controle
              </h1>

              <p className="mt-3 hidden max-w-2xl text-muted-foreground md:block">
                Controle sua locadora com mais organização, rapidez e segurança.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <Button
                onClick={() => navigate("/novo-aluguel")}
                className="rounded-[30px] px-6"
              >
                Novo Aluguel
              </Button>

              <Button
                variant="secondary"
                onClick={goToDevolucao}
                className="gap-2 rounded-[30px] px-6"
              >
                <ArrowDownToLine className="h-4 w-4" />
                Dar Baixa
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:gap-6 xl:grid-cols-4">
          <div className="relative overflow-hidden rounded-[22px] md:rounded-[30px] border border-green-500/20 bg-gradient-to-br from-green-500/10 to-background p-4 md:p-6">
            <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-green-500/10 blur-2xl" />
            <div className="relative z-10">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl md:mb-5 md:h-14 md:w-14 md:rounded-2xl bg-green-500/15">
                <DollarSign className="h-5 w-5 md:h-7 md:w-7 text-green-500" />
              </div>
              <p className="text-xs text-muted-foreground md:text-sm">Faturamento Total</p>
              <h2 className="mt-1 text-xl font-black md:mt-2 md:text-3xl">
                {formatCurrency(faturamento)}
              </h2>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[22px] md:rounded-[30px] border border-primary/20 bg-gradient-to-br from-primary/10 to-background p-4 md:p-6">
            <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
            <div className="relative z-10">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl md:mb-5 md:h-14 md:w-14 md:rounded-2xl bg-primary/15">
                <FileText className="h-5 w-5 md:h-7 md:w-7 text-primary" />
              </div>
              <p className="text-xs text-muted-foreground md:text-sm">Locações Ativas</p>
              <h2 className="mt-1 text-xl font-black md:mt-2 md:text-3xl">{ativas.length}</h2>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[22px] md:rounded-[30px] border border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 to-background p-4 md:p-6">
            <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-yellow-500/10 blur-2xl" />
            <div className="relative z-10">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl md:mb-5 md:h-14 md:w-14 md:rounded-2xl bg-yellow-500/15">
                <TruckIcon className="h-5 w-5 md:h-7 md:w-7 text-yellow-500" />
              </div>
              <p className="text-xs text-muted-foreground md:text-sm">Saídas Hoje</p>
              <h2 className="mt-1 text-xl font-black md:mt-2 md:text-3xl">{saidasHoje.length}</h2>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[22px] md:rounded-[30px] border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-background p-4 md:p-6">
            <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-cyan-500/10 blur-2xl" />
            <div className="relative z-10">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl md:mb-5 md:h-14 md:w-14 md:rounded-2xl bg-cyan-500/15">
                <ArrowDownToLine className="h-5 w-5 md:h-7 md:w-7 text-cyan-500" />
              </div>
              <p className="text-xs text-muted-foreground md:text-sm">Retornos Hoje</p>
              <h2 className="mt-1 text-xl font-black md:mt-2 md:text-3xl">{retornosHoje.length}</h2>
            </div>
          </div>
        </div>

        <div className="hidden gap-6 lg:grid lg:grid-cols-3">
          <button
            type="button"
            onClick={() => navigate("/novo-aluguel")}
            className="rounded-[30px] border border-border bg-card p-6 text-left transition hover:scale-[1.02] hover:border-primary/30"
          >
            <FileText className="mb-5 h-10 w-10 text-primary" />
            <h3 className="text-xl font-bold">Novo Aluguel</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Criar contrato e iniciar nova locação.
            </p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/clientes")}
            className="rounded-[30px] border border-border bg-card p-6 text-left transition hover:scale-[1.02] hover:border-primary/30"
          >
            <TruckIcon className="mb-5 h-10 w-10 text-primary" />
            <h3 className="text-xl font-bold">Clientes</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Gerencie seus clientes cadastrados.
            </p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/financeiro")}
            className="rounded-[30px] border border-border bg-card p-6 text-left transition hover:scale-[1.02] hover:border-primary/30"
          >
            <DollarSign className="mb-5 h-10 w-10 text-primary" />
            <h3 className="text-xl font-bold">Financeiro</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Controle entradas, saídas e faturamento.
            </p>
          </button>
        </div>

        <div className="rounded-[28px] border border-border bg-card p-4 md:rounded-[35px] md:p-6">
          <div className="mb-4 md:mb-6">
            <h2 className="text-lg font-black md:text-2xl">Disponibilidade de Estoque</h2>
            <p className="text-sm text-muted-foreground">
              Equipamentos disponíveis para locação
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : equipamentos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum equipamento cadastrado.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-3">
              {equipamentos.map((eq) => {
                const quantidadeDisponivel = Number(eq.quantidade_disponivel || 0);
                const status = getEstoqueStatus(quantidadeDisponivel);

                return (
                  <div
                    key={eq.id}
                    className={`rounded-[20px] border p-3 md:rounded-[25px] md:p-5 ${status.boxClass}`}
                  >
                    <div className="flex flex-col-reverse items-start gap-2 md:flex-row md:justify-between md:gap-4">
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground md:text-xs">
                          {eq.nome || "Sem nome"}
                        </p>

                        <h3 className={`mt-1 text-2xl font-black md:mt-3 md:text-4xl ${status.valueClass}`}>
                          {quantidadeDisponivel}
                        </h3>

                        <p className="text-xs text-muted-foreground md:text-sm">
                          unidades disponíveis
                        </p>
                      </div>

                      <Badge
                        variant="outline"
                        className={`shrink-0 rounded-full border-current bg-background/60 text-[10px] md:text-xs ${status.textClass}`}
                      >
                        {status.label}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-[28px] border border-border bg-card p-4 md:rounded-[35px] md:p-6">
          <div className="mb-4 md:mb-6">
            <h2 className="text-lg font-black md:text-2xl">Avisos e Cobranças</h2>
            <p className="text-sm text-muted-foreground">
              Locações próximas do vencimento
            </p>
          </div>

          {loading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : locacoesAvisos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma locação ativa cadastrada.
            </p>
          ) : (
            <div className="space-y-4">
              {locacoesAvisos.map((locacao) => {
                const status = getCobrancaStatus(locacao.data_previsao_entrega);
                const quantidadePecas = getQuantidadePecas(locacao);

                return (
                  <div
                    key={locacao.id}
                    className="rounded-[20px] border border-border bg-secondary/50 p-4 md:rounded-[25px] md:p-5"
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <h3 className="text-base font-bold md:text-lg">
                          #{locacao.numero_contrato ?? "-"} —{" "}
                          {locacao.clientes?.nome_completo || "Sem cliente"}
                        </h3>

                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground md:mt-3 md:text-sm">
                          <p>Locou: {formatDate(locacao.data_inicio || "")}</p>
                          <p>
                            Devolve:{" "}
                            {locacao.data_previsao_entrega
                              ? formatDate(locacao.data_previsao_entrega)
                              : "Sem previsão"}
                          </p>
                          <p>Peças: {quantidadePecas}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Badge
                          className={
                            status.label === "Vencido"
                              ? "bg-red-100 text-red-700"
                              : status.label === "Vencendo hoje"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-green-100 text-green-700"
                          }
                        >
                          {status.label}
                        </Badge>

                        <Button
                          size="sm"
                          className={`rounded-[30px] ${status.buttonClass}`}
                          onClick={() => abrirWhatsApp(locacao)}
                        >
                          {status.acao}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}