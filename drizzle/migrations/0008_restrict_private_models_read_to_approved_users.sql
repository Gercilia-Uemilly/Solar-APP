ALTER POLICY modelos_privados_leitura ON storage.objects TO authenticated USING (
  bucket_id = 'modelos-privados'
  AND (public.is_user_approved((SELECT auth.uid())) OR public.is_admin((SELECT auth.uid())))
);