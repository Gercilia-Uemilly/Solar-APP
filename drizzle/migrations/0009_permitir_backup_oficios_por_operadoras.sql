CREATE OR REPLACE FUNCTION public.registrar_backup_oficio(p_oficio_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_oficio public.oficios%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sua sessão expirou. Entre novamente no Solar para criar a cópia de segurança.';
  END IF;

  IF NOT (public.is_user_approved(v_uid) OR public.is_admin(v_uid)) THEN
    RAISE EXCEPTION 'Seu usuário ainda não está aprovado para criar cópias de segurança.';
  END IF;

  SELECT *
    INTO v_oficio
    FROM public.oficios
   WHERE id = p_oficio_id
     AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ofício não encontrado para criar a cópia de segurança.';
  END IF;

  IF v_oficio.author_id IS DISTINCT FROM v_uid AND NOT public.is_admin(v_uid) THEN
    RAISE EXCEPTION 'Você só pode criar cópias de segurança dos seus próprios ofícios.';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.oficios_backup
     WHERE oficio_id = p_oficio_id
       AND backup_em >= now() - interval '5 minutes'
  ) THEN
    RETURN jsonb_build_object('status', 'recent');
  END IF;

  INSERT INTO public.oficios_backup (oficio_id, dados)
  VALUES (p_oficio_id, to_jsonb(v_oficio));

  RETURN jsonb_build_object('status', 'saved');
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_backup_oficio(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_backup_oficio(uuid) TO authenticated;

COMMENT ON FUNCTION public.registrar_backup_oficio(uuid) IS 'Guarda a versão atual de um ofício antes da edição por sua autora ou por administrador.';