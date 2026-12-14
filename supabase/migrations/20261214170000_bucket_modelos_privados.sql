-- Bucket privado para materiais de apoio (ex.: áudio explicativo do termo de autorização).
-- Leitura: qualquer usuário logado (via URL assinada). Envio/troca/remoção: só admin.
INSERT INTO storage.buckets (id, name, public)
VALUES ('modelos-privados', 'modelos-privados', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "modelos_privados_leitura" ON storage.objects;
CREATE POLICY "modelos_privados_leitura" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'modelos-privados');

DROP POLICY IF EXISTS "modelos_privados_insert_admin" ON storage.objects;
CREATE POLICY "modelos_privados_insert_admin" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'modelos-privados'
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'));

DROP POLICY IF EXISTS "modelos_privados_update_admin" ON storage.objects;
CREATE POLICY "modelos_privados_update_admin" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'modelos-privados'
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'))
  WITH CHECK (bucket_id = 'modelos-privados'
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'));

DROP POLICY IF EXISTS "modelos_privados_delete_admin" ON storage.objects;
CREATE POLICY "modelos_privados_delete_admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'modelos-privados'
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'));
