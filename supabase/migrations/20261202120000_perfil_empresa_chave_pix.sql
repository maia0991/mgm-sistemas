-- Chave Pix da locadora, usada nas mensagens de cobrança pelo WhatsApp.
ALTER TABLE public.perfil_empresa ADD COLUMN IF NOT EXISTS chave_pix text;
