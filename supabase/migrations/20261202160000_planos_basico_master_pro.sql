-- Planos: Básico, Master (+ notas fiscais), Pró (+ automações).
-- (Já aplicada no Supabase em 02/12/2026.)
CREATE TABLE IF NOT EXISTS public.planos (
  codigo text PRIMARY KEY,
  nome text NOT NULL,
  valor numeric(10,2),          -- NULL = preço ainda não definido
  ordem int NOT NULL DEFAULT 0
);

INSERT INTO public.planos (codigo, nome, valor, ordem) VALUES
  ('basico', 'Básico', 49.90, 1),
  ('master', 'Master', NULL, 2),
  ('pro',    'Pró',    NULL, 3)
ON CONFLICT (codigo) DO NOTHING;

ALTER TABLE public.planos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS planos_select_autenticados ON public.planos;
CREATE POLICY planos_select_autenticados ON public.planos
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS planos_admin_all ON public.planos;
CREATE POLICY planos_admin_all ON public.planos
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Normaliza planos antigos/vazios para Básico.
UPDATE public.locadoras SET plano = 'basico'
  WHERE plano IS NULL OR lower(trim(plano)) NOT IN ('teste', 'basico', 'master', 'pro');

ALTER TABLE public.locadoras ALTER COLUMN plano SET DEFAULT 'basico';

ALTER TABLE public.locadoras DROP CONSTRAINT IF EXISTS locadoras_plano_valido;
ALTER TABLE public.locadoras ADD CONSTRAINT locadoras_plano_valido
  CHECK (plano IS NULL OR plano IN ('teste', 'basico', 'master', 'pro'));
