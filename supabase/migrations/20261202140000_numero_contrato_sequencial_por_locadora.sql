-- Número de contrato em sequência por locadora, começando em 1001.
-- Locações antigas mantêm o número que já têm.
-- (Já aplicada no Supabase em 02/12/2026.)

CREATE TABLE IF NOT EXISTS public.contador_contratos (
  locadora_id uuid PRIMARY KEY REFERENCES public.locadoras(id) ON DELETE CASCADE,
  ultimo_numero bigint NOT NULL
);

-- Só a função abaixo mexe nesta tabela (sem políticas = ninguém acessa pela API).
ALTER TABLE public.contador_contratos ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.definir_numero_contrato()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
declare
  v_locadora uuid;
  v_numero bigint;
begin
  v_locadora := coalesce(NEW.locadora_id, public.get_user_locadora_id(auth.uid()));

  if v_locadora is null then
    return NEW; -- sem locadora: mantém o comportamento antigo
  end if;

  NEW.locadora_id := v_locadora;

  loop
    insert into public.contador_contratos as c (locadora_id, ultimo_numero)
    values (v_locadora, 1001)
    on conflict (locadora_id)
      do update set ultimo_numero = c.ultimo_numero + 1
    returning ultimo_numero into v_numero;

    -- pula números que já existam nessa locadora (ex.: antigos aleatórios)
    exit when not exists (
      select 1 from public.locacoes
      where locadora_id = v_locadora and numero_contrato = v_numero
    );
  end loop;

  NEW.numero_contrato := v_numero;
  return NEW;
end;
$$;

REVOKE EXECUTE ON FUNCTION public.definir_numero_contrato() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_definir_numero_contrato ON public.locacoes;
CREATE TRIGGER trg_definir_numero_contrato
  BEFORE INSERT ON public.locacoes
  FOR EACH ROW EXECUTE FUNCTION public.definir_numero_contrato();

-- Nunca repetir número dentro da mesma locadora.
CREATE UNIQUE INDEX IF NOT EXISTS locacoes_locadora_numero_contrato_uidx
  ON public.locacoes (locadora_id, numero_contrato);
