-- Apagar a conta de um operador não pode apagar os ofícios dele.
-- Antes: oficios.author_id tinha ON DELETE CASCADE, então remover a conta
-- apagava todos os ofícios da pessoa (foi assim que o 2512/2026 sumiu).
-- Agora: o banco recusa apagar uma conta que ainda tem ofícios. O Solar
-- desativa a pessoa em vez de apagar, e a lista mostra "Usuário inativo".
ALTER TABLE public.oficios
  DROP CONSTRAINT IF EXISTS oficios_author_id_fkey;

ALTER TABLE public.oficios
  ADD CONSTRAINT oficios_author_id_fkey
  FOREIGN KEY (author_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
