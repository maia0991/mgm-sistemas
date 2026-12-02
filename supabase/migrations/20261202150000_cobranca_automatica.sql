-- Cobrança automática da mensalidade (Pix).
-- (Já aplicada no Supabase em 02/12/2026.)

-- 1) Chave por locadora. Novas contas já nascem ligadas; as que existiam
--    antes ficaram desligadas até o admin decidir.
ALTER TABLE public.locadoras
  ADD COLUMN IF NOT EXISTS cobranca_automatica boolean NOT NULL DEFAULT true;
-- (Na aplicação original: UPDATE public.locadoras SET cobranca_automatica = false
--  WHERE created_at < now();)

-- 2) Ferramentas de agendamento e chamadas HTTP.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 3) Token secreto que o agendamento envia à função (gerado no Vault).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'cron_cobrancas_token') THEN
    PERFORM vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'cron_cobrancas_token',
      'Token do agendamento de cobranças automáticas'
    );
  END IF;
END $$;

-- 4) A função de borda confere o token por aqui (só o service_role chama).
CREATE OR REPLACE FUNCTION public.cron_token_valido(p_token text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(p_token, '') <> ''
     AND EXISTS (
       SELECT 1 FROM vault.decrypted_secrets
       WHERE name = 'cron_cobrancas_token' AND decrypted_secret = p_token
     );
$$;

REVOKE EXECUTE ON FUNCTION public.cron_token_valido(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cron_token_valido(text) TO service_role;

-- 5) Agendamento: todo dia às 08:47 (Brasília) = 11:47 UTC.
SELECT cron.unschedule('gerar-cobrancas-automaticas')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'gerar-cobrancas-automaticas');

SELECT cron.schedule(
  'gerar-cobrancas-automaticas',
  '47 11 * * *',
  $$
  SELECT net.http_post(
    url := 'https://nlkknqofbtlgpclyffxx.supabase.co/functions/v1/gerar-cobrancas-automaticas',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-token', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_cobrancas_token')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
