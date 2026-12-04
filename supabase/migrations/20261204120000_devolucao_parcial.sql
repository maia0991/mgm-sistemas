-- Devolução parcial (já aplicada no Supabase em 04/12/2026).
-- As peças devolvidas viram uma locação própria já finalizada (com o valor
-- delas até a data da devolução); a locação original continua ativa com o
-- restante. Tudo numa transação; roda com as permissões de quem chama (RLS).
CREATE OR REPLACE FUNCTION public.registrar_devolucao_parcial(
  p_locacao_id uuid,
  p_itens jsonb,                 -- [{"item_id": uuid, "quantidade": int}]
  p_data_devolucao date,
  p_valor_avaria numeric,
  p_valor_total numeric,         -- valor das peças devolvidas (+avaria -desconto)
  p_valor_pago numeric,          -- quanto foi pago agora por essas peças
  p_novo_total_original numeric, -- novo total da locação original (restante)
  p_conta_receber jsonb DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_orig record;
  v_item record;
  v_elem jsonb;
  v_qtd int;
  v_nova_id uuid;
  v_nova_numero bigint;
  v_restante int;
  v_devolvidas int := 0;
BEGIN
  SELECT * INTO v_orig FROM public.locacoes
  WHERE id = p_locacao_id AND coalesce(situacao, '') = 'ativo'
  FOR UPDATE;

  IF v_orig.id IS NULL THEN
    RAISE EXCEPTION 'Locação não encontrada ou não está ativa';
  END IF;

  IF p_itens IS NULL OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Informe as peças devolvidas';
  END IF;

  INSERT INTO public.locacoes (
    locadora_id, cliente_id, data_inicio, data_previsao_entrega,
    data_devolucao_real, situacao, cobrar_domingo, taxa_entrega,
    valor_desconto, valor_avaria, valor_total_final, valor_total_pago,
    notas_observacoes
  ) VALUES (
    v_orig.locadora_id, v_orig.cliente_id, v_orig.data_inicio, p_data_devolucao,
    p_data_devolucao, 'finalizado', v_orig.cobrar_domingo, 0,
    0, coalesce(p_valor_avaria, 0), p_valor_total, coalesce(p_valor_pago, 0),
    'Devolução parcial do contrato #' || v_orig.numero_contrato
  )
  RETURNING id, numero_contrato INTO v_nova_id, v_nova_numero;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    v_qtd := coalesce((v_elem->>'quantidade')::int, 0);
    CONTINUE WHEN v_qtd <= 0;

    SELECT * INTO v_item FROM public.itens_locacao
    WHERE id = (v_elem->>'item_id')::uuid AND locacao_id = p_locacao_id
    FOR UPDATE;

    IF v_item.id IS NULL THEN
      RAISE EXCEPTION 'Item não pertence a esta locação';
    END IF;
    IF v_qtd > v_item.quantidade_locada THEN
      RAISE EXCEPTION 'Quantidade devolvida maior que a alugada';
    END IF;

    INSERT INTO public.itens_locacao (
      locacao_id, equipamento_id, quantidade_locada, valor_diaria_fechado,
      locadora_id, data_inicio_cobranca, tipo_cobranca
    ) VALUES (
      v_nova_id, v_item.equipamento_id, v_qtd, v_item.valor_diaria_fechado,
      v_item.locadora_id, coalesce(v_item.data_inicio_cobranca, v_orig.data_inicio),
      v_item.tipo_cobranca
    );

    IF v_qtd = v_item.quantidade_locada THEN
      DELETE FROM public.itens_locacao WHERE id = v_item.id;
    ELSE
      UPDATE public.itens_locacao
      SET quantidade_locada = quantidade_locada - v_qtd
      WHERE id = v_item.id;
    END IF;

    UPDATE public.equipamentos
    SET quantidade_disponivel = coalesce(quantidade_disponivel, 0) + v_qtd
    WHERE id = v_item.equipamento_id;

    v_devolvidas := v_devolvidas + v_qtd;
  END LOOP;

  IF v_devolvidas = 0 THEN
    RAISE EXCEPTION 'Informe as peças devolvidas';
  END IF;

  SELECT coalesce(sum(quantidade_locada), 0) INTO v_restante
  FROM public.itens_locacao WHERE locacao_id = p_locacao_id;

  IF v_restante = 0 THEN
    RAISE EXCEPTION 'Todas as peças foram devolvidas: use a devolução completa';
  END IF;

  UPDATE public.locacoes
  SET valor_total_final = p_novo_total_original
  WHERE id = p_locacao_id;

  IF p_conta_receber IS NOT NULL AND coalesce((p_conta_receber->>'valor')::numeric, 0) > 0 THEN
    INSERT INTO public.contas_receber (
      locadora_id, usuario_id, descricao, cliente_nome, categoria, valor,
      data_vencimento, status, forma_pagamento, observacao
    ) VALUES (
      v_orig.locadora_id,
      auth.uid(),
      'Devolução parcial #' || v_nova_numero || ' (contrato #' || v_orig.numero_contrato || ')',
      p_conta_receber->>'cliente_nome',
      'Locação',
      (p_conta_receber->>'valor')::numeric,
      (p_conta_receber->>'data_vencimento')::date,
      'pendente',
      NULL,
      p_conta_receber->>'observacao'
    );
  END IF;

  RETURN json_build_object(
    'ok', true,
    'numero_contrato_parcial', v_nova_numero,
    'pecas_devolvidas', v_devolvidas,
    'pecas_restantes', v_restante
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.registrar_devolucao_parcial(uuid, jsonb, date, numeric, numeric, numeric, numeric, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_devolucao_parcial(uuid, jsonb, date, numeric, numeric, numeric, numeric, jsonb) TO authenticated;
