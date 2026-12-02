import { maskCPF, maskCNPJ, maskTelefone, onlyNumbers } from "@/lib/masks";

export type TipoChavePix = "cpf" | "cnpj" | "telefone" | "email" | "aleatoria";

export const TIPOS_CHAVE_PIX: { valor: TipoChavePix; nome: string; exemplo: string }[] = [
  { valor: "cpf", nome: "CPF", exemplo: "000.000.000-00" },
  { valor: "cnpj", nome: "CNPJ", exemplo: "00.000.000/0000-00" },
  { valor: "telefone", nome: "Telefone", exemplo: "(00) 00000-0000" },
  { valor: "email", nome: "E-mail", exemplo: "seuemail@exemplo.com" },
  { valor: "aleatoria", nome: "Chave aleatória", exemplo: "123e4567-e89b-12d3-a456-426614174000" },
];

/** Aplica a pontuação certa enquanto a pessoa digita. */
export function formatarChavePix(tipo: TipoChavePix, valor: string): string {
  switch (tipo) {
    case "cpf":
      return maskCPF(valor);
    case "cnpj":
      return maskCNPJ(valor);
    case "telefone":
      return maskTelefone(valor);
    case "email":
      return valor.trim().toLowerCase();
    case "aleatoria":
      return valor.trim().toLowerCase().replace(/[^0-9a-f-]/g, "").slice(0, 36);
  }
}

/** Retorna uma mensagem de erro, ou null se a chave estiver ok. */
export function validarChavePix(tipo: TipoChavePix, valor: string): string | null {
  const v = valor.trim();
  if (!v) return null; // chave é opcional
  const n = onlyNumbers(v);
  switch (tipo) {
    case "cpf":
      return n.length === 11 ? null : "O CPF precisa ter 11 números.";
    case "cnpj":
      return n.length === 14 ? null : "O CNPJ precisa ter 14 números.";
    case "telefone":
      return n.length === 10 || n.length === 11 ? null : "Informe o telefone com DDD.";
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "E-mail inválido.";
    case "aleatoria":
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v)
        ? null
        : "A chave aleatória tem 32 letras/números no formato 123e4567-e89b-12d3-a456-426614174000.";
  }
}

/** Tenta descobrir o tipo de uma chave já salva (contas antigas, sem tipo). */
export function adivinharTipoChavePix(valor: string): TipoChavePix {
  const v = valor.trim();
  if (v.includes("@")) return "email";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) return "aleatoria";
  const n = onlyNumbers(v);
  if (n.length === 14) return "cnpj";
  if (/[()]/.test(v) || (n.length === 11 && /^\d{2}9/.test(n) && !/\./.test(v))) return "telefone";
  if (n.length === 11) return "cpf";
  return "telefone";
}
