-- Preços dos planos Master e Pró. (Já aplicada no Supabase em 02/12/2026.)
UPDATE public.planos SET valor = 89.90 WHERE codigo = 'master';
UPDATE public.planos SET valor = 129.90 WHERE codigo = 'pro';
