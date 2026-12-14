-- Impede dois ofícios ativos com o mesmo número, a partir de 15/12/2026.
-- Os duplicados antigos (anteriores a esta data) ficam como estão e não entram no índice.
-- Ofícios excluídos (deleted_at) ou cancelados não contam; numero nulo/vazio também não.
CREATE UNIQUE INDEX IF NOT EXISTS uq_oficios_ano_numero_ativos
ON public.oficios (ano, numero)
WHERE deleted_at IS NULL
  AND status <> 'Cancelado'
  AND numero IS NOT NULL
  AND numero <> ''
  AND created_at >= TIMESTAMPTZ '2026-12-15 00:00:00+00';
