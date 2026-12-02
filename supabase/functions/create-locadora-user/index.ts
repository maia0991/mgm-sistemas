// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-api-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const TRIAL_DAYS = 7;
const TRIAL_PLAN = "teste";

// Data de hoje (fuso de São Paulo) + N dias, no formato AAAA-MM-DD.
function dateInSaoPauloPlusDays(days: number): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const d = new Date(today + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Senha aleatória sem caracteres que confundem (0/O, 1/l/I).
function generatePassword(length = 10): string {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

// Comparação em tempo constante para a chave da API.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let createdUserId: string | null = null;
  let createdLocadoraId: string | null = null;
  let createdPerfilId: string | null = null;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Variáveis de ambiente não configuradas" }),
        { status: 500, headers: corsHeaders }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Quem pode criar locadoras:
    // 1. Um administrador logado (painel Admin → Locadoras): cria qualquer plano.
    // 2. Uma integração com a chave de teste (header x-api-key; segredo
    //    TRIAL_API_KEY ou a chave "trial_api_key" do Vault):
    //    cria SOMENTE contas de teste de 7 dias. Mesmo que a chave vaze,
    //    não é possível criar contas pagas ou com vencimento longo.
    // Sem uma dessas duas, a chamada é recusada.
    const apiKeyHeader = (req.headers.get("x-api-key") ?? "").trim();
    const trialApiKey = (Deno.env.get("TRIAL_API_KEY") ?? "").trim();
    let viaTrialApiKey = false;

    if (apiKeyHeader) {
      // Vale a chave do segredo TRIAL_API_KEY ou a guardada no Vault (trial_api_key).
      let chaveValida = !!trialApiKey && safeEqual(apiKeyHeader, trialApiKey);
      if (!chaveValida) {
        const { data: valida } = await supabase.rpc("trial_api_key_valida", {
          p_token: apiKeyHeader,
        });
        chaveValida = valida === true;
      }
      if (!chaveValida) {
        return new Response(
          JSON.stringify({ error: "Não autorizado" }),
          { status: 401, headers: corsHeaders }
        );
      }
      viaTrialApiKey = true;
    } else {
      const authHeader = req.headers.get("Authorization") ?? "";
      const token = authHeader.replace(/^Bearer\s+/i, "").trim();

      if (!token) {
        return new Response(
          JSON.stringify({ error: "Não autorizado" }),
          { status: 401, headers: corsHeaders }
        );
      }

      const { data: callerData, error: callerError } =
        await supabase.auth.getUser(token);

      if (callerError || !callerData?.user?.id) {
        return new Response(
          JSON.stringify({ error: "Não autorizado" }),
          { status: 401, headers: corsHeaders }
        );
      }

      const { data: adminRole, error: adminRoleError } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", callerData.user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (adminRoleError || !adminRole) {
        return new Response(
          JSON.stringify({ error: "Apenas administradores podem criar locadoras" }),
          { status: 403, headers: corsHeaders }
        );
      }
    }

    const body = await req.json();

    const nome = String(body.nome ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const telefone = body.telefone ? String(body.telefone).trim() : null;

    // Conta de teste: pedida pelo admin (trial: true) ou obrigatória via chave da API.
    const isTrial = viaTrialApiKey || body.trial === true;

    let password = String(body.password ?? "").trim();
    let senhaGerada: string | null = null;
    if (isTrial && !password) {
      senhaGerada = generatePassword();
      password = senhaGerada;
    }

    const planoPedido = String(body.plano ?? "").trim().toLowerCase();
    const plano = isTrial
      ? TRIAL_PLAN
      : ["basico", "master", "pro"].includes(planoPedido)
        ? planoPedido
        : "basico";
    const data_vencimento = isTrial
      ? dateInSaoPauloPlusDays(TRIAL_DAYS)
      : body.data_vencimento
        ? String(body.data_vencimento).trim()
        : null;

    if (!nome || !email || !password) {
      return new Response(
        JSON.stringify({ error: "nome, email e password são obrigatórios" }),
        { status: 400, headers: corsHeaders }
      );
    }

    if (password.length < 6) {
      return new Response(
        JSON.stringify({ error: "A senha deve ter no mínimo 6 caracteres" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return new Response(
        JSON.stringify({ error: "E-mail inválido" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const { data: usersData, error: usersError } =
      await supabase.auth.admin.listUsers();

    if (usersError) {
      console.error("Erro ao listar usuários:", usersError);
      return new Response(
        JSON.stringify({ error: "Erro ao validar usuários existentes" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const users = usersData?.users || [];

    const userExists = users.some(
      (user: any) => user.email?.toLowerCase() === email
    );

    if (userExists) {
      return new Response(
        JSON.stringify({
          error: "A user with this email address has already been registered",
        }),
        { status: 400, headers: corsHeaders }
      );
    }

    const { data: existingLocadora, error: existingLocadoraError } =
      await supabase
        .from("locadoras")
        .select("id")
        .eq("email", email)
        .maybeSingle();

    if (existingLocadoraError) {
      console.error(
        "Erro ao verificar locadora existente:",
        existingLocadoraError
      );
      return new Response(
        JSON.stringify({ error: "Erro ao verificar locadora existente" }),
        { status: 400, headers: corsHeaders }
      );
    }

    if (existingLocadora) {
      return new Response(
        JSON.stringify({ error: "Já existe uma locadora com esse e-mail" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const { data: userData, error: userError } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nome },
      });

    if (userError || !userData?.user?.id) {
      console.error("Erro ao criar usuário:", userError);
      return new Response(
        JSON.stringify({ error: userError?.message || "Erro ao criar usuário" }),
        { status: 400, headers: corsHeaders }
      );
    }

    createdUserId = userData.user.id;

    const { data: locadoraData, error: locadoraError } = await supabase
      .from("locadoras")
      .insert({
        nome,
        email,
        telefone,
        plano,
        data_vencimento,
        ativo: true,
        bloqueio_total: false,
        bloqueio_parcial: false,
      })
      .select("id, nome, email")
      .single();

    if (locadoraError || !locadoraData?.id) {
      console.error("Erro ao criar locadora:", locadoraError);

      if (createdUserId) {
        await supabase.auth.admin.deleteUser(createdUserId);
      }

      return new Response(
        JSON.stringify({
          error: locadoraError?.message || "Erro ao criar locadora",
        }),
        { status: 400, headers: corsHeaders }
      );
    }

    createdLocadoraId = locadoraData.id;
    createdPerfilId = crypto.randomUUID();

    const { error: perfilError } = await supabase.from("perfis").insert({
      id: createdPerfilId,
      user_id: createdUserId,
      locadora_id: createdLocadoraId,
      nome,
      email,
    });

    if (perfilError) {
      console.error("Erro ao criar perfil:", perfilError);

      if (createdLocadoraId) {
        await supabase.from("locadoras").delete().eq("id", createdLocadoraId);
      }

      if (createdUserId) {
        await supabase.auth.admin.deleteUser(createdUserId);
      }

      return new Response(
        JSON.stringify({
          error: perfilError.message || "Erro ao criar perfil",
        }),
        { status: 400, headers: corsHeaders }
      );
    }

    const { error: roleError } = await supabase.from("user_roles").insert({
      user_id: createdUserId,
      role: "locadora",
    });

    if (roleError) {
      console.error("Erro ao criar role:", roleError);

      if (createdPerfilId) {
        await supabase.from("perfis").delete().eq("id", createdPerfilId);
      }

      if (createdLocadoraId) {
        await supabase.from("locadoras").delete().eq("id", createdLocadoraId);
      }

      if (createdUserId) {
        await supabase.auth.admin.deleteUser(createdUserId);
      }

      return new Response(
        JSON.stringify({
          error: roleError.message || "Erro ao criar role do usuário",
        }),
        { status: 400, headers: corsHeaders }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        user_id: createdUserId,
        locadora_id: createdLocadoraId,
        perfil_id: createdPerfilId,
        teste: isTrial,
        plano,
        data_vencimento,
        // Só é devolvida quando a senha foi gerada aqui (conta de teste sem senha informada).
        senha_gerada: senhaGerada,
        message: isTrial
          ? `Conta de teste criada (${TRIAL_DAYS} dias)`
          : "Locadora cadastrada com sucesso",
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    console.error("Erro interno na function:", err);

    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Erro interno",
      }),
      { status: 500, headers: corsHeaders }
    );
  }
});