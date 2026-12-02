import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Webhook do Mercado Pago.
// Segurança:
// - O status do pagamento SEMPRE é consultado direto na API do Mercado Pago
//   (nunca confiamos no corpo da requisição).
// - Cada cobrança só é processada UMA vez. Antes, reenviar o ID de um
//   pagamento antigo aprovado liberava mais 30 dias de graça.
// - O pagamento precisa ser o mesmo registrado na cobrança e o valor pago
//   precisa cobrir o valor da cobrança.

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

serve(async (req) => {
  try {
    if (req.method !== "POST") return json({ ok: true });

    const url = new URL(req.url);
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    // O Mercado Pago também envia outros tipos de aviso (merchant_order etc.).
    const tipo = body?.type || body?.topic || url.searchParams.get("type") ||
      url.searchParams.get("topic");
    if (tipo && tipo !== "payment") {
      return json({ ignorado: true, motivo: `tipo ${tipo}` });
    }

    const paymentId = String(
      body?.data?.id ||
        url.searchParams.get("data.id") ||
        url.searchParams.get("id") ||
        body?.resource?.toString().split("/").pop() ||
        ""
    ).trim();

    if (!/^\d+$/.test(paymentId)) {
      return json({ error: "payment id ausente ou inválido" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const mpToken = Deno.env.get("MERCADO_PAGO_ACCESS_TOKEN")!;

    const supabase = createClient(supabaseUrl, serviceKey);

    const mpRes = await fetch(
      `https://api.mercadopago.com/v1/payments/${paymentId}`,
      { headers: { Authorization: `Bearer ${mpToken}` } }
    );

    if (!mpRes.ok) {
      console.error("Mercado Pago não encontrou o pagamento", paymentId, mpRes.status);
      return json({ error: "pagamento não encontrado no Mercado Pago" }, 400);
    }

    const payment = await mpRes.json();
    const cobrancaId = payment?.external_reference;

    if (!cobrancaId) {
      return json({ ignorado: true, motivo: "sem external_reference" });
    }

    const { data: cobranca, error: cobrancaError } = await supabase
      .from("cobrancas_locadoras")
      .select("*")
      .eq("id", cobrancaId)
      .maybeSingle();

    if (cobrancaError || !cobranca) {
      return json({ error: "cobrança não encontrada" }, 404);
    }

    if (payment.status !== "approved") {
      return json({ ok: true, status: payment.status });
    }

    if (cobranca.status === "pago") {
      return json({ ok: true, motivo: "cobrança já processada" });
    }

    if (
      cobranca.mercado_pago_id &&
      String(cobranca.mercado_pago_id) !== String(payment.id)
    ) {
      console.error("Pagamento não pertence à cobrança", payment.id, cobranca.id);
      return json({ ignorado: true, motivo: "pagamento não pertence à cobrança" });
    }

    const valorPago = Number(payment.transaction_amount ?? 0);
    const valorCobranca = Number(cobranca.valor ?? 0);
    if (valorPago + 0.009 < valorCobranca) {
      console.error("Valor pago menor que a cobrança", valorPago, valorCobranca);
      return json({ ignorado: true, motivo: "valor pago menor que a cobrança" });
    }

    // Marca como pago só se ainda não estiver pago (evita processar 2x em paralelo).
    const { data: marcada, error: marcarError } = await supabase
      .from("cobrancas_locadoras")
      .update({
        status: "pago",
        mercado_pago_id: String(payment.id),
        data_pagamento: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", cobranca.id)
      .neq("status", "pago")
      .select("id");

    if (marcarError) {
      console.error("Erro ao marcar cobrança como paga", marcarError);
      return json({ error: "erro ao atualizar cobrança" }, 500);
    }

    if (!marcada || marcada.length === 0) {
      return json({ ok: true, motivo: "cobrança já processada" });
    }

    const hoje = new Date();
    const novoVencimento = new Date();

    if (cobranca.data_vencimento) {
      const vencimentoAtual = new Date(cobranca.data_vencimento + "T12:00:00");
      if (vencimentoAtual > hoje) {
        novoVencimento.setTime(vencimentoAtual.getTime());
      }
    }

    novoVencimento.setDate(novoVencimento.getDate() + 30);

    const { error: locadoraError } = await supabase
      .from("locadoras")
      .update({
        ativo: true,
        bloqueio_parcial: false,
        data_vencimento: novoVencimento.toISOString().split("T")[0],
      })
      .eq("id", cobranca.locadora_id);

    if (locadoraError) {
      console.error("Erro ao renovar locadora", locadoraError);
      return json({ error: "erro ao renovar locadora" }, 500);
    }

    return json({ ok: true });
  } catch (error) {
    console.error("Erro no webhook", error);
    return json({ error: "erro interno" }, 500);
  }
});
