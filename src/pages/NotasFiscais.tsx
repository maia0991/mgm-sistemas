import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  PLANOS_PAGOS,
  formatarValorPlano,
  nomePlano,
  temNotaFiscal,
} from "@/lib/planos";
import { Receipt, MessageCircle, Lock, Check, Sparkles } from "lucide-react";

// Mesmo número de contato usado no aviso financeiro e no suporte.
const WHATSAPP_NUMBER = "5599984132226";

function linkWhatsApp(texto: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto)}`;
}

export default function NotasFiscaisPage() {
  const { locadoraId } = useAuth();
  const [plano, setPlano] = useState<string | null>(null);
  const [nomeLocadora, setNomeLocadora] = useState("");
  const [valoresPlanos, setValoresPlanos] = useState<Record<string, number | null>>({});
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (!locadoraId) return;

    async function carregar() {
      const [locRes, planosRes] = await Promise.all([
        supabase
          .from("locadoras")
          .select("nome, plano")
          .eq("id", locadoraId!)
          .maybeSingle(),
        // public.planos ainda não está nos tipos gerados do Supabase.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (supabase as any).from("planos").select("codigo, valor"),
      ]);

      setPlano(locRes.data?.plano ?? null);
      setNomeLocadora(locRes.data?.nome ?? "");

      const mapa: Record<string, number | null> = {};
      for (const p of (planosRes.data as { codigo: string; valor: number | null }[]) ?? []) {
        mapa[p.codigo] = p.valor;
      }
      setValoresPlanos(mapa);
      setCarregando(false);
    }

    void carregar();
  }, [locadoraId]);

  const liberado = temNotaFiscal(plano);

  return (
    <Layout>
      <div className="animate-fade-in space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Notas Fiscais</h1>
          <p className="text-muted-foreground">
            Emissão de notas fiscais direto do sistema
          </p>
        </div>

        {carregando ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : liberado ? (
          // Plano Master ou Pró: a emissão ainda está chegando.
          <div className="rounded-[30px] border border-border bg-card p-12 text-center space-y-4">
            <div className="flex justify-center">
              <div className="rounded-2xl bg-primary/10 p-4">
                <Receipt className="h-10 w-10 text-primary" />
              </div>
            </div>

            <h2 className="text-xl font-semibold text-foreground">Em Breve</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              A emissão de notas fiscais está incluída no seu plano{" "}
              <strong>{nomePlano(plano)}</strong> e está em fase final de
              desenvolvimento. Em breve você poderá emitir a nota dos seus
              aluguéis e serviços (como montagem e frete) com poucos cliques,
              já com os dados do cliente preenchidos, e enviar para ele pelo
              WhatsApp ou e-mail.
            </p>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Para emitir, será necessário o certificado digital da sua empresa
              (e-CNPJ A1).
            </p>
          </div>
        ) : (
          // Plano Básico ou teste: convite para upgrade.
          <div className="rounded-[30px] border border-border bg-card p-8 md:p-12 space-y-6">
            <div className="text-center space-y-3">
              <div className="flex justify-center">
                <div className="rounded-2xl bg-primary/10 p-4">
                  <Lock className="h-10 w-10 text-primary" />
                </div>
              </div>
              <h2 className="text-xl font-semibold text-foreground">
                Emissão de notas fiscais nos planos Master e Pró
              </h2>
              <p className="text-muted-foreground max-w-lg mx-auto">
                Seu plano atual é o <strong>{nomePlano(plano)}</strong>. Faça o
                upgrade para emitir a nota dos seus aluguéis e serviços direto
                do sistema, com os dados do cliente já preenchidos, e enviar
                pelo WhatsApp ou e-mail.
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {PLANOS_PAGOS.map((p) => {
                const atual =
                  p.codigo === "basico" && !temNotaFiscal(plano);
                const destaque = p.codigo === "master";
                return (
                  <div
                    key={p.codigo}
                    className={
                      "rounded-2xl border p-5 space-y-2 " +
                      (destaque ? "border-primary bg-primary/5" : "border-border")
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{p.nome}</span>
                      {atual && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                          Seu plano
                        </span>
                      )}
                      {destaque && (
                        <span className="flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                          <Sparkles className="h-3 w-3" /> Recomendado
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatarValorPlano(valoresPlanos[p.codigo])}
                    </p>
                    <p className="text-sm">{p.descricao}</p>
                    {p.codigo !== "basico" && (
                      <p className="flex items-center gap-1 text-sm text-green-600">
                        <Check className="h-4 w-4" /> Emissão de notas fiscais
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild className="rounded-[30px]">
                <a
                  href={linkWhatsApp(
                    `Olá! Quero fazer o upgrade da ${nomeLocadora || "minha locadora"} para o plano Master (com emissão de notas fiscais).`
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Quero o plano Master
                </a>
              </Button>
              <Button asChild variant="outline" className="rounded-[30px]">
                <a
                  href={linkWhatsApp(
                    `Olá! Quero fazer o upgrade da ${nomeLocadora || "minha locadora"} para o plano Pró (notas fiscais + automações).`
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  Quero o plano Pró
                </a>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
