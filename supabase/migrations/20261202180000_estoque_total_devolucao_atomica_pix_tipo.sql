-- (Já aplicadas no Supabase em 02/12/2026.)

-- 1) Estoque total = disponível + peças em locações ativas (o cadastro
--    gravava só o disponível e o total ficava 0).
UPDATE public.equipamentos e
SET quantidade_total = e.quantidade_disponivel + coalesce((
  SELECT sum(i.quantidade_locada)
  FROM public.itens_locacao i
  JOIN public.locacoes l ON l.id = i.locacao_id
  WHERE i.equipamento_id = e.id AND l.situacao = 'ativo'
), 0)
WHERE coalesce(e.quantidade_total, 0) < coalesce(e.quantidade_disponivel, 0)
   OR coalesce(e.quantidade_total, 0) = 0;

-- 2) Devolução em uma única operação (finaliza locação + conta a receber +
--    estoque). Roda com as permissões de quem chama (RLS vale).
CREATE OR REPLACE FUNCTION public.registrar_devolucao(
  p_locacao_id uuid,
  p_data_devolucao date,
  p_valor_avaria numeric,
  p_valor_total_final numeric,
  p_valor_total_pago numeric,
  p_conta_receber jsonb DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_locacao record;
BEGIN
  UPDATE public.locacoes
  SET data_devolucao_real = p_data_devolucao,
      valor_avaria = coalesce(p_valor_avaria, 0),
      valor_total_final = p_valor_total_final,
      valor_total_pago = p_valor_total_pago,
      situacao = 'finalizado'
  WHERE id = p_locacao_id
    AND coalesce(situacao, '') <> 'finalizado'
  RETURNING id, locadora_id, numero_contrato INTO v_locacao;

  IF v_locacao.id IS NULL THEN
    RAISE EXCEPTION 'Locação não encontrada ou já finalizada';
  END IF;

  IF p_conta_receber IS NOT NULL AND coalesce((p_conta_receber->>'valor')::numeric, 0) > 0 THEN
    INSERT INTO public.contas_receber (
      locadora_id, usuario_id, descricao, cliente_nome, categoria, valor,
      data_vencimento, status, forma_pagamento, observacao
    ) VALUES (
      v_locacao.locadora_id,
      auth.uid(),
      coalesce(p_conta_receber->>'descricao', 'Débito da locação #' || v_locacao.numero_contrato),
      p_conta_receber->>'cliente_nome',
      coalesce(p_conta_receber->>'categoria', 'Locação'),
      (p_conta_receber->>'valor')::numeric,
      (p_conta_receber->>'data_vencimento')::date,
      'pendente',
      NULL,
      p_conta_receber->>'observacao'
    );
  END IF;

  UPDATE public.equipamentos e
  SET quantidade_disponivel = coalesce(e.quantidade_disponivel, 0) + x.qtd
  FROM (
    SELECT equipamento_id, sum(quantidade_locada) AS qtd
    FROM public.itens_locacao
    WHERE locacao_id = p_locacao_id
    GROUP BY equipamento_id
  ) x
  WHERE e.id = x.equipamento_id;

  RETURN json_build_object('ok', true, 'numero_contrato', v_locacao.numero_contrato);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.registrar_devolucao(uuid, date, numeric, numeric, numeric, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_devolucao(uuid, date, numeric, numeric, numeric, jsonb) TO authenticated;

-- 3) Tipo da chave Pix.
ALTER TABLE public.perfil_empresa ADD COLUMN IF NOT EXISTS chave_pix_tipo text;
ALTER TABLE public.perfil_empresa DROP CONSTRAINT IF EXISTS perfil_empresa_chave_pix_tipo_valido;
ALTER TABLE public.perfil_empresa ADD CONSTRAINT perfil_empresa_chave_pix_tipo_valido
  CHECK (chave_pix_tipo IS NULL OR chave_pix_tipo IN ('cpf','cnpj','telefone','email','aleatoria'));
