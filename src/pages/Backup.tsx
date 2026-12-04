import { useState } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { gerarXlsx, baixarArquivo, Aba } from "@/lib/xlsx";
import { HardDrive, Download, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

// Algumas tabelas ainda não estão nos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

type Linha = Record<string, unknown>;

function dataBR(v: unknown) {
  if (!v) return "";
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join("/") : String(v);
}

function num(v: unknown) {
  return v === null || v === undefined || v === "" ? "" : Number(v);
}

async function buscar(tabela: string, select = "*") {
  const { data, error } = await db.from(tabela).select(select).limit(10000);
  if (error) throw new Error(`${tabela}: ${error.message}`);
  return (data || []) as Linha[];
}

export default function BackupPage() {
  const [gerando, setGerando] = useState(false);

  async function exportar() {
    try {
      setGerando(true);

      const [clientes, equipamentos, locacoes, itens, receber, pagar, sangrias, dias] =
        await Promise.all([
          buscar("clientes"),
          buscar("equipamentos"),
          buscar("locacoes", "*, clientes(nome_completo)"),
          buscar("itens_locacao", "*, equipamentos(nome), locacoes(numero_contrato)"),
          buscar("contas_receber"),
          buscar("contas_pagar"),
          buscar("sangrias"),
          buscar("dias_nao_cobrados"),
        ]);

      const abas: Aba[] = [
        {
          nome: "Clientes",
          cabecalho: ["Nome", "CPF/CNPJ", "WhatsApp", "Endereço", "Número", "Bairro", "Cidade", "Estado", "CEP", "Ativo", "Observações"],
          linhas: clientes.map((c) => [c.nome_completo, c.cpf_cnpj, c.whatsapp, c.endereco, c.numero, c.bairro, c.cidade, c.estado, c.cep, c.ativo, c.notas_observacoes] as never),
        },
        {
          nome: "Equipamentos",
          cabecalho: ["Nome", "Descrição", "Diária (R$)", "Mensal (R$)", "Estoque total", "Disponível", "Ativo"],
          linhas: equipamentos.map((e) => [e.nome, e.descricao, num(e.valor_diaria), num(e.valor_mensal), num(e.quantidade_total), num(e.quantidade_disponivel), e.ativo] as never),
        },
        {
          nome: "Locações",
          cabecalho: ["Contrato", "Cliente", "Situação", "Saída", "Previsão de devolução", "Devolvido em", "Taxa de entrega (R$)", "Desconto (R$)", "Avaria (R$)", "Total (R$)", "Pago (R$)", "Cobra domingo", "Observações"],
          linhas: locacoes
            .sort((a, b) => Number(a.numero_contrato || 0) - Number(b.numero_contrato || 0))
            .map((l) => [
              num(l.numero_contrato),
              (l.clientes as Linha | null)?.nome_completo,
              l.situacao,
              dataBR(l.data_inicio),
              dataBR(l.data_previsao_entrega),
              dataBR(l.data_devolucao_real),
              num(l.taxa_entrega),
              num(l.valor_desconto),
              num(l.valor_avaria),
              num(l.valor_total_final),
              num(l.valor_total_pago),
              l.cobrar_domingo,
              l.notas_observacoes,
            ] as never),
        },
        {
          nome: "Itens das locações",
          cabecalho: ["Contrato", "Equipamento", "Quantidade", "Valor (R$)", "Cobrança", "Início da cobrança"],
          linhas: itens.map((i) => [
            num((i.locacoes as Linha | null)?.numero_contrato),
            (i.equipamentos as Linha | null)?.nome,
            num(i.quantidade_locada),
            num(i.valor_diaria_fechado),
            i.tipo_cobranca === "mensal" ? "Mensal" : "Diária",
            dataBR(i.data_inicio_cobranca),
          ] as never),
        },
        {
          nome: "Contas a receber",
          cabecalho: ["Descrição", "Cliente", "Categoria", "Valor (R$)", "Vencimento", "Situação", "Recebido em", "Forma", "Observação"],
          linhas: receber.map((c) => [c.descricao, c.cliente_nome, c.categoria, num(c.valor), dataBR(c.data_vencimento), c.status, dataBR(c.data_recebimento), c.forma_pagamento, c.observacao] as never),
        },
        {
          nome: "Contas a pagar",
          cabecalho: ["Descrição", "Fornecedor", "Categoria", "Valor (R$)", "Vencimento", "Situação", "Pago em", "Forma", "Saiu do caixa", "Observação"],
          linhas: pagar.map((c) => [c.descricao, c.fornecedor, c.categoria, num(c.valor), dataBR(c.data_vencimento), c.status, dataBR(c.data_pagamento), c.forma_pagamento, c.retirar_do_caixa, c.observacao] as never),
        },
        {
          nome: "Sangrias",
          cabecalho: ["Data", "Valor (R$)", "Motivo", "Forma", "Observação"],
          linhas: sangrias.map((s) => [dataBR(s.created_at), num(s.valor), s.motivo, s.forma_pagamento, s.observacao] as never),
        },
        {
          nome: "Dias não cobrados",
          cabecalho: ["Data", "Descrição", "Ativo"],
          linhas: dias.map((d) => [dataBR(d.data), d.descricao || d.nome, d.ativo] as never),
        },
      ];

      const hoje = new Date().toLocaleDateString("pt-BR").split("/").reverse().join("-");
      baixarArquivo(gerarXlsx(abas), `backup-mgm-sistemas-${hoje}.xlsx`);

      const total = abas.reduce((a, b) => a + b.linhas.length, 0);
      toast.success(`Backup gerado com ${total} registros!`);
    } catch (error) {
      console.error("Erro ao gerar backup:", error);
      toast.error("Erro ao gerar o backup. Tente novamente.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <Layout>
      <div className="animate-fade-in space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground md:text-3xl">Backup</h1>
          <p className="text-muted-foreground">Baixe uma cópia de todos os seus dados</p>
        </div>

        <div className="space-y-5 rounded-[30px] border border-border bg-card p-8 text-center md:p-12">
          <div className="flex justify-center">
            <div className="rounded-2xl bg-primary/10 p-4">
              <HardDrive className="h-10 w-10 text-primary" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-foreground">Exportar tudo para Excel</h2>
            <p className="mx-auto max-w-lg text-muted-foreground">
              Gera uma planilha com clientes, equipamentos, locações, itens,
              contas a receber, contas a pagar, sangrias e dias não cobrados,
              cada um numa aba. Abre no Excel, Google Planilhas e LibreOffice.
            </p>
          </div>

          <Button onClick={exportar} disabled={gerando} className="rounded-[30px] px-8">
            <Download className="mr-2 h-4 w-4" />
            {gerando ? "Gerando..." : "Baixar backup (Excel)"}
          </Button>

          <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
            Os dados são seus. Guarde a planilha em um lugar seguro.
          </p>
        </div>
      </div>
    </Layout>
  );
}
