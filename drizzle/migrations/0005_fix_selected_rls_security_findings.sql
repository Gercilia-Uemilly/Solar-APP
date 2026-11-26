-- 1. scripts_backup_26nov: enable RLS and restrict to admins
ALTER TABLE public.scripts_backup_26nov ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.scripts_backup_26nov FROM anon;
DROP POLICY IF EXISTS "Admins manage scripts_backup_26nov" ON public.scripts_backup_26nov;
CREATE POLICY "Admins manage scripts_backup_26nov"
  ON public.scripts_backup_26nov
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 2. cerebro_ligacoes: require approved team member or admin
DROP POLICY IF EXISTS "cerebro_ligacoes: logado le" ON public.cerebro_ligacoes;
DROP POLICY IF EXISTS "cerebro_ligacoes: logado escreve" ON public.cerebro_ligacoes;
DROP POLICY IF EXISTS "cerebro_ligacoes: logado muda" ON public.cerebro_ligacoes;

CREATE POLICY "cerebro_ligacoes: logado le"
  ON public.cerebro_ligacoes
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

CREATE POLICY "cerebro_ligacoes: logado escreve"
  ON public.cerebro_ligacoes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()))
    AND (criado_por IS NULL OR criado_por = auth.uid())
  );

CREATE POLICY "cerebro_ligacoes: logado muda"
  ON public.cerebro_ligacoes
  FOR UPDATE
  TO authenticated
  USING (
    (public.is_user_approved(auth.uid()) AND criado_por = auth.uid())
    OR public.is_admin(auth.uid())
  )
  WITH CHECK (
    (public.is_user_approved(auth.uid()) AND criado_por = auth.uid())
    OR public.is_admin(auth.uid())
  );

-- 3. roteamento: require approved team member or admin for SELECT
DROP POLICY IF EXISTS "roteamento: logado le" ON public.roteamento;
CREATE POLICY "roteamento: logado le"
  ON public.roteamento
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

-- 4. cerebro_notas: require approved team member or admin
DROP POLICY IF EXISTS "cerebro_notas: logado le" ON public.cerebro_notas;
DROP POLICY IF EXISTS "cerebro_notas: logado escreve" ON public.cerebro_notas;
DROP POLICY IF EXISTS "cerebro_notas: logado muda" ON public.cerebro_notas;

CREATE POLICY "cerebro_notas: logado le"
  ON public.cerebro_notas
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

CREATE POLICY "cerebro_notas: logado escreve"
  ON public.cerebro_notas
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()))
    AND (autor_id IS NULL OR autor_id = auth.uid())
  );

CREATE POLICY "cerebro_notas: logado muda"
  ON public.cerebro_notas
  FOR UPDATE
  TO authenticated
  USING (
    (public.is_user_approved(auth.uid()) AND autor_id = auth.uid())
    OR public.is_admin(auth.uid())
  )
  WITH CHECK (
    (public.is_user_approved(auth.uid()) AND autor_id = auth.uid())
    OR public.is_admin(auth.uid())
  );

-- 5. oficio_numeracao: require approved team member or admin for SELECT
DROP POLICY IF EXISTS "autenticados_veem_numeracao" ON public.oficio_numeracao;
CREATE POLICY "autenticados_veem_numeracao"
  ON public.oficio_numeracao
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

-- 6. clippings: require approved team member or admin for SELECT
DROP POLICY IF EXISTS "Authenticated users read clippings" ON public.clippings;
CREATE POLICY "Authenticated users read clippings"
  ON public.clippings
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

-- 7. oficios: remove open anon INSERT policy
DROP POLICY IF EXISTS "anon pode inserir oficios" ON public.oficios;

-- 8. oficio_status_history: require approved team member or admin
DROP POLICY IF EXISTS "auth read status history" ON public.oficio_status_history;
DROP POLICY IF EXISTS "auth insert status history" ON public.oficio_status_history;

CREATE POLICY "auth read status history"
  ON public.oficio_status_history
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

CREATE POLICY "auth insert status history"
  ON public.oficio_status_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()))
    AND (alterado_por IS NULL OR alterado_por = auth.uid())
  );

-- 9. error_logs: bind user_id to caller and require non-empty error_message
DROP POLICY IF EXISTS "Authenticated users can insert error logs" ON public.error_logs;
CREATE POLICY "Authenticated users can insert error logs"
  ON public.error_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (user_id IS NULL OR user_id = auth.uid())
    AND length(trim(error_message)) > 0
  );

-- 10. cerebro_vigia_paginas: require approved team member or admin for SELECT
DROP POLICY IF EXISTS "vigia: logado le" ON public.cerebro_vigia_paginas;
CREATE POLICY "vigia: logado le"
  ON public.cerebro_vigia_paginas
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

-- 11. mensagem_reacoes: only allow reading reactions on messages the caller can read
DROP POLICY IF EXISTS "Autenticados veem reacoes" ON public.mensagem_reacoes;
CREATE POLICY "Autenticados veem reacoes"
  ON public.mensagem_reacoes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.mensagens m
      WHERE m.id = mensagem_reacoes.mensagem_id
        AND (
          m.para_user_id = auth.uid()
          OR m.de_user_id = auth.uid()
          OR (m.para_user_id IS NULL AND public.is_admin(auth.uid()))
        )
    )
  );

-- 12. login_attempts: validate identifier instead of WITH CHECK (true)
DROP POLICY IF EXISTS "Anyone can insert login attempts" ON public.login_attempts;
CREATE POLICY "Anyone can insert login attempts"
  ON public.login_attempts
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    identifier IS NOT NULL
    AND length(trim(identifier)) > 0
    AND length(identifier) <= 255
  );

-- 13. cerebro_busca: require approved team member or admin for SELECT
DROP POLICY IF EXISTS "cerebro_busca: logado le" ON public.cerebro_busca;
CREATE POLICY "cerebro_busca: logado le"
  ON public.cerebro_busca
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

-- 14. versoes_oficio: require approved team member or admin for SELECT
DROP POLICY IF EXISTS "Authenticated users read versoes" ON public.versoes_oficio;
CREATE POLICY "Authenticated users read versoes"
  ON public.versoes_oficio
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

-- 15. dossie_operador: remove open anon ALL policy and restrict to approved/admin
DROP POLICY IF EXISTS "anon pode tudo no dossie_operador" ON public.dossie_operador;
REVOKE ALL ON public.dossie_operador FROM anon;
CREATE POLICY "Approved users manage dossie_operador"
  ON public.dossie_operador
  FOR ALL
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()))
  WITH CHECK (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

-- 16. cerebro_sugestoes: require approved team member or admin
DROP POLICY IF EXISTS "cerebro_sugestoes: logado le" ON public.cerebro_sugestoes;
DROP POLICY IF EXISTS "cerebro_sugestoes: logado escreve" ON public.cerebro_sugestoes;
DROP POLICY IF EXISTS "cerebro_sugestoes: logado muda" ON public.cerebro_sugestoes;

CREATE POLICY "cerebro_sugestoes: logado le"
  ON public.cerebro_sugestoes
  FOR SELECT
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

CREATE POLICY "cerebro_sugestoes: logado escreve"
  ON public.cerebro_sugestoes
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()));

CREATE POLICY "cerebro_sugestoes: logado muda"
  ON public.cerebro_sugestoes
  FOR UPDATE
  TO authenticated
  USING (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()))
  WITH CHECK (
    (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()))
    AND (decidido_por IS NULL OR decidido_por = auth.uid())
  );

-- 17. storage.objects (respostas-oficios): bind SELECT to approved team members or admins
DROP POLICY IF EXISTS "Autenticados leem respostas-oficios" ON storage.objects;
CREATE POLICY "Approved users read respostas-oficios"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'respostas-oficios'
    AND (public.is_user_approved(auth.uid()) OR public.is_admin(auth.uid()))
  );