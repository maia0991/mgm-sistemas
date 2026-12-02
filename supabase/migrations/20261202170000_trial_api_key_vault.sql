-- Chave para criar SOMENTE contas de teste de 7 dias (usada pela função
-- create-locadora-user no header x-api-key). Gerada no Vault.
-- (Já aplicada no Supabase em 02/12/2026.)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'trial_api_key') THEN
    PERFORM vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'trial_api_key',
      'Chave que só cria contas de teste de 7 dias'
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.trial_api_key_valida(p_token text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(p_token, '') <> ''
     AND EXISTS (
       SELECT 1 FROM vault.decrypted_secrets
       WHERE name = 'trial_api_key' AND decrypted_secret = p_token
     );
$$;

REVOKE EXECUTE ON FUNCTION public.trial_api_key_valida(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trial_api_key_valida(text) TO service_role;
