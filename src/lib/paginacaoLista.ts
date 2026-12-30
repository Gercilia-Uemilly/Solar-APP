/**
 * Página efetiva da lista.
 *
 * Busca, filtro e ordenação mudam o tamanho da lista. Se a página atual
 * passar a não existir (ex.: a pessoa estava na página 3 e a busca achou
 * 1 ofício), a tela mostraria um vazio falso. Aqui a página volta para a
 * última página que realmente existe.
 */
export function paginaEfetiva(pagina: number, totalPaginas: number): number {
  const total = Math.max(1, Math.floor(totalPaginas));
  const p = Math.floor(pagina);
  if (!Number.isFinite(p) || p < 1) return 1;
  return Math.min(p, total);
}

/** Itens da página efetiva, nunca um vazio por página inexistente. */
export function itensDaPagina<T>(itens: T[], pagina: number, porPagina: number): T[] {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const p = paginaEfetiva(pagina, totalPaginas);
  return itens.slice((p - 1) * porPagina, p * porPagina);
}
