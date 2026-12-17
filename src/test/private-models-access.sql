-- Run with the Lovable Cloud read-query tool. All rows must report passed=true.
-- Shared templates are available to approved operators and administrators,
-- never to anonymous, unknown or blocked non-administrator accounts.
WITH identities AS (
  SELECT 'anonymous'::text AS scenario, NULL::uuid AS user_id, false AS expected
  UNION ALL
  SELECT 'unknown', '00000000-0000-0000-0000-000000000000'::uuid, false
  UNION ALL
  SELECT 'profile:' || coalesce(p.status, 'pending'), p.id,
    coalesce(p.status = 'aprovado', false) OR EXISTS (
      SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role = 'admin'
    )
  FROM public.profiles p
), checks AS (
  SELECT scenario, expected,
    coalesce(public.is_user_approved(user_id) OR public.is_admin(user_id), false) AS actual
  FROM identities
)
SELECT scenario, count(*) AS tested, bool_and(actual = expected) AS passed
FROM checks GROUP BY scenario;