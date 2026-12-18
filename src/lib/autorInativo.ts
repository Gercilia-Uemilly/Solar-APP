export interface PerfilAtivo {
  id: string;
  active: boolean | null;
}

/**
 * Diz se o autor de um ofício saiu do Solar.
 * Conta como inativo quem foi desativado (active = false) ou quem não tem mais perfil.
 * Enquanto a lista de perfis não carregou (null), ninguém é marcado, para não errar.
 */
export function isAutorInativo(
  authorId: string | null | undefined,
  perfis: Map<string, boolean | null> | null,
): boolean {
  if (!perfis || !authorId) return false;
  if (!perfis.has(authorId)) return true;
  return perfis.get(authorId) === false;
}

export function mapaDePerfis(lista: PerfilAtivo[] | null | undefined): Map<string, boolean | null> | null {
  if (!lista) return null;
  return new Map(lista.map((p) => [p.id, p.active]));
}

export const ROTULO_USUARIO_INATIVO = "Usuário inativo";
