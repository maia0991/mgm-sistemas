import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Gera automaticamente a cobrança Pix da mensalidade de cada locadora
// alguns dias antes do vencimento (mesmo QR Code / Pix copia e cola da
// tela Admin → Pagamentos). Roda todo dia pelo agendamento (pg_cron).
//
// Quem pode chamar:
// - o agendamento, com o header x-cron-token (token guardado no Vault);
// - o administrador logado (para rodar na hora, se precisar).
//
// Regras:
// - só locadoras ativas, com "cobrança automática" ligada e fora do teste;
// - o valor vem do plano da locadora (tabela public.planos); plano sem
//   preço definido é pulado;
// - gera quando faltam DIAS_ANTES dias ou menos para o vencimento
//   (ou se já venceu e não há cobrança);
// - nunca gera duas vezes: se já existe cobrança pendente, ou paga para o
//   mesmo vencimento, pula;
// - quando o Pix é pago, o payment-webhook renova o vencimento (+30 dias).

const DIAS_ANTES = 5;
const DIAS_VALIDADE_PIX_APOS_VENCIMENTO = 10;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: corsHeaders });

function hojeSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function somarDias(dataISO: string, dias: number): string {
  const d = new Date(dataISO + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const mpToken = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN");

    if (!mpToken) return json({ error: "MERCADO_PAGO_ACCESS_TOKEN ausente" }, 500);

    const supabase = createClient(supabaseUrl, serviceKey);

    // --- Autorização ---------------------------------------------------
    let autorizado = false;

    const cronToken = (req.headers.get("x-cron-token") ?? "").trim();
    if (cronToken) {
      const { data: valido, error } = await supabase.rpc("cron_token_valido", {
        p_token: cronToken,
      });
      if (error) console.error("Erro ao validar token do agendamento", error);
      autorizado = valido === true;
    } else {
      const token = (req.headers.get("Authorization") ?? "")
        .replace(/^Bearer\s+/i, "")
        .trim();
      if (token) {
        const { data: userData } = await supabase.auth.getUser(token);
        if (userData?.user?.id) {
          const { data: adminRole } = await supabase
            .from("user_roles")
            .select("id")
            .eq("user_id", userData.user.id)
            .eq("role", "admin")
            .maybeSingle();
          autorizado = !!adminRole;
        }
      }
    }

    if (!autorizado) return json({ error: "Não autorizado" }, 401);

    // --- Preço de cada plano (tabela public.planos) -----------------------
    const { data: planos, error: planosError } = await supabase
      .from("planos")
      .select("codigo, valor");

    if (planosError) {
      console.error("Erro ao buscar planos", planosError);
      return json({ error: "Erro ao buscar planos" }, 500);
    }

    const valorDoPlano = (plano: string | null): number | null => {
      const p = (plano || "").trim().toLowerCase();
      const codigo = ["master", "pro"].includes(p) ? p : "basico";
      const v = planos?.find((x) => x.codigo === codigo)?.valor;
      return v === null || v === undefined ? null : Number(v);
    };

    // --- Seleção das locadoras ------------------------------------------
    const hoje = hojeSaoPaulo();
    const limite = somarDias(hoje, DIAS_ANTES);

    const { data: locadoras, error: locError } = await supabase
      .from("locadoras")
      .select("id, nome, email, plano, data_vencimento")
      .eq("ativo", true)
      .eq("cobranca_automatica", true)
      .not("data_vencimento", "is", null)
      .lte("data_vencimento", limite);

    if (locError) {
      console.error("Erro ao buscar locadoras", locError);
      return json({ error: "Erro ao buscar locadoras" }, 500);
    }

    const resultado = {
      hoje,
      geradas: [] as string[],
      puladas: [] as { locadora: string; motivo: string }[],
      erros: [] as { locadora: string; erro: string }[],
    };

    for (const loc of locadoras ?? []) {
      const nome = loc.nome || loc.id;

      if ((loc.plano || "").trim().toLowerCase() === "teste") {
        resultado.puladas.push({ locadora: nome, motivo: "conta de teste" });
        continue;
      }

      if (!loc.email) {
        resultado.puladas.push({ locadora: nome, motivo: "sem e-mail" });
        continue;
      }

      const valorMensalidade = valorDoPlano(loc.plano);
      if (!valorMensalidade || valorMensalidade <= 0) {
        resultado.puladas.push({
          locadora: nome,
          motivo: "plano sem preço definido",
        });
        continue;
      }

      // Já existe cobrança pendente, ou paga para este vencimento?
      const { data: existentes, error: exError } = await supabase
        .from("cobrancas_locadoras")
        .select("id, status, data_vencimento")
        .eq("locadora_id", loc.id)
        .in("status", ["pendente", "pago"]);

      if (exError) {
        resultado.erros.push({ locadora: nome, erro: "erro ao ler cobranças" });
        continue;
      }

      const jaTem = (existentes ?? []).some(
        (c) =>
          c.status === "pendente" ||
          (c.status === "pago" && c.data_vencimento === loc.data_vencimento)
      );

      if (jaTem) {
        resultado.puladas.push({ locadora: nome, motivo: "já tem cobrança" });
        continue;
      }

      // Cria a cobrança
      const { data: cobranca, error: insError } = await supabase
        .from("cobrancas_locadoras")
        .insert({
          locadora_id: loc.id,
          valor: valorMensalidade,
          descricao: `Mensalidade MGM Sistemas - ${nome}`,
          status: "pendente",
          data_vencimento: loc.data_vencimento,
        })
        .select()
        .single();

      if (insError || !cobranca) {
        console.error("Erro ao criar cobrança", insError);
        resultado.erros.push({ locadora: nome, erro: "erro ao criar cobrança" });
        continue;
      }

      // Validade do Pix: alguns dias depois do vencimento (mínimo amanhã).
      let validade = somarDias(
        loc.data_vencimento,
        DIAS_VALIDADE_PIX_APOS_VENCIMENTO
      );
      if (validade <= hoje) validade = somarDias(hoje, DIAS_VALIDADE_PIX_APOS_VENCIMENTO);

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);

        const mpRes = await fetch("https://api.mercadopago.com/v1/payments", {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${mpToken}`,
            "Content-Type": "application/json",
            "X-Idempotency-Key": cobranca.id,
          },
          body: JSON.stringify({
            transaction_amount: valorMensalidade,
            description: cobranca.descricao,
            payment_method_id: "pix",
            payer: { email: loc.email },
            external_reference: cobranca.id,
            date_of_expiration: `${validade}T23:59:59.000-03:00`,
            notification_url: `${supabaseUrl}/functions/v1/payment-webhook`,
          }),
        });

        clearTimeout(timeout);
        const payment = await mpRes.json();

        if (!mpRes.ok) {
          console.error("Mercado Pago recusou", nome, payment);
          await supabase
            .from("cobrancas_locadoras")
            .update({ status: "cancelado", updated_at: new Date().toISOString() })
            .eq("id", cobranca.id);
          resultado.erros.push({
            locadora: nome,
            erro: `Mercado Pago recusou: ${payment?.message ?? mpRes.status}`,
          });
          continue;
        }

        const td = payment?.point_of_interaction?.transaction_data ?? {};

        await supabase
          .from("cobrancas_locadoras")
          .update({
            mercado_pago_id: String(payment.id),
            link_pagamento: td.ticket_url ?? null,
            qr_code: td.qr_code ?? null,
            qr_code_base64: td.qr_code_base64 ?? null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", cobranca.id);

        resultado.geradas.push(nome);
      } catch (e) {
        console.error("Erro ao gerar Pix", nome, e);
        await supabase
          .from("cobrancas_locadoras")
          .update({ status: "cancelado", updated_at: new Date().toISOString() })
          .eq("id", cobranca.id);
        resultado.erros.push({ locadora: nome, erro: "erro ao gerar Pix" });
      }
    }

    console.log("Cobranças automáticas", JSON.stringify(resultado));
    return json(resultado);
  } catch (error) {
    console.error("Erro na geração automática", error);
    return json({ error: "erro interno" }, 500);
  }
});
