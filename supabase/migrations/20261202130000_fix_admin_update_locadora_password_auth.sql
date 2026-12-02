-- Corrige falha: sem login, auth.uid() é NULL, a checagem "role <> 'admin'"
-- virava NULL e a função seguia trocando a senha. Agora exige admin de verdade.
-- (Já aplicada no Supabase em 02/12/2026.)
CREATE OR REPLACE FUNCTION public.admin_update_locadora_password(p_locadora_id uuid, p_new_password text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $function$
declare
  v_user_id uuid;
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    return json_build_object('error', 'Acesso restrito ao administrador');
  end if;

  if p_new_password is null or length(trim(p_new_password)) < 6 then
    return json_build_object('error', 'A nova senha deve ter pelo menos 6 caracteres');
  end if;

  select user_id into v_user_id
  from public.perfis
  where locadora_id = p_locadora_id
    and user_id is not null
  limit 1;

  if v_user_id is null then
    return json_build_object('error', 'Utilizador auth vinculado a esta locadora não foi encontrado');
  end if;

  update auth.users
  set encrypted_password = crypt(p_new_password, gen_salt('bf')),
      updated_at = now()
  where id = v_user_id;

  return json_build_object('success', true, 'message', 'Senha atualizada com sucesso!');
end;
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_update_locadora_password(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_locadora_password(uuid, text) TO authenticated;
