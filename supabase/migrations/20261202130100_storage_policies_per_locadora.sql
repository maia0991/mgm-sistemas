-- Cada locadora só lê/grava/apaga arquivos da própria pasta (<locadora_id>/...).
-- Admin continua com acesso a tudo. Ninguém sem login lista os arquivos.
-- (Já aplicada no Supabase em 02/12/2026.)

-- Fotos de entrega: deixam de ser públicas (o contrato usa link assinado).
DROP POLICY IF EXISTS "Fotos entrega public read" ON storage.objects;
DROP POLICY IF EXISTS "Fotos entrega authenticated upload" ON storage.objects;
DROP POLICY IF EXISTS "Fotos entrega authenticated update" ON storage.objects;
DROP POLICY IF EXISTS "Fotos entrega authenticated delete" ON storage.objects;

CREATE POLICY "Fotos entrega locadora select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'fotos-entrega' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));

CREATE POLICY "Fotos entrega locadora insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'fotos-entrega' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));

CREATE POLICY "Fotos entrega locadora update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'fotos-entrega' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())))
  WITH CHECK (bucket_id = 'fotos-entrega' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));

CREATE POLICY "Fotos entrega locadora delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'fotos-entrega' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));

UPDATE storage.buckets SET public = false WHERE id = 'fotos-entrega';

-- Logos: o bucket continua público (a logo aparece no contrato pelo link
-- público), mas ninguém lista os arquivos e cada locadora só mexe na própria.
DROP POLICY IF EXISTS "Permitir visualizar logos" ON storage.objects;
DROP POLICY IF EXISTS "Permitir upload de logos autenticado" ON storage.objects;
DROP POLICY IF EXISTS "Permitir atualizar logos autenticado" ON storage.objects;
DROP POLICY IF EXISTS "Permitir deletar logos autenticado" ON storage.objects;

CREATE POLICY "Logos locadora select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'logos' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));

CREATE POLICY "Logos locadora insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'logos' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));

CREATE POLICY "Logos locadora update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'logos' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())))
  WITH CHECK (bucket_id = 'logos' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));

CREATE POLICY "Logos locadora delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'logos' AND (
    (storage.foldername(name))[1] = public.get_user_locadora_id(auth.uid())::text
    OR public.is_admin(auth.uid())));
