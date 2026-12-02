// Planos do MGM Sistemas (um em cima do outro):
// - Básico: tudo o que o sistema já faz.
// - Master: Básico + emissão de notas fiscais.
// - Pró:    Master + automações (ex.: cobrança automática dos clientes).
// Os valores mensais ficam na tabela public.planos (o Supabase usa o mesmo
// valor na cobrança automática da mensalidade).

export type CodigoPlano = "teste" | "basico" | "master" | "pro";

export const PLANOS_PAGOS: {
  codigo: Exclude<CodigoPlano, "teste">;
  nome: string;
  descricao: string;
}[] = [
  {
    codigo: "basico",
    nome: "Básico",
    descricao: "Tudo o que o sistema já faz: aluguéis, contratos, devolução, financeiro e cobrança com um clique.",
  },
  {
    codigo: "master",
    nome: "Master",
    descricao: "Tudo do Básico + emissão de notas fiscais.",
  },
  {
    codigo: "pro",
    nome: "Pró",
    descricao: "Tudo do Master + automações, como a cobrança automática dos seus clientes.",
  },
];

/** Converte o valor salvo no banco (inclusive antigos/vazios) para um plano conhecido. */
export function normalizarPlano(plano?: string | null): CodigoPlano {
  const p = (plano || "").trim().toLowerCase();
  if (p === "teste") return "teste";
  if (p === "master") return "master";
  if (p === "pro" || p === "pró") return "pro";
  return "basico"; // "basico", "mensal", vazio ou desconhecido
}

export function nomePlano(plano?: string | null): string {
  const p = normalizarPlano(plano);
  if (p === "teste") return "Teste (7 dias)";
  return PLANOS_PAGOS.find((x) => x.codigo === p)?.nome ?? "Básico";
}

export function temNotaFiscal(plano?: string | null): boolean {
  const p = normalizarPlano(plano);
  return p === "master" || p === "pro";
}

export function temAutomacoes(plano?: string | null): boolean {
  return normalizarPlano(plano) === "pro";
}

export function formatarValorPlano(valor?: number | string | null): string {
  if (valor === null || valor === undefined || valor === "") return "valor a definir";
  return (
    Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + "/mês"
  );
}
