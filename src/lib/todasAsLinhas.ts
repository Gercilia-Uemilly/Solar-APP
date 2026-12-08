/**
 * O backend devolve no máximo 1000 linhas por consulta.
 * Busca em lotes até acabar, para listas que precisam de todos os registros.
 *
 * O primeiro lote vai sozinho (listas pequenas fazem uma única requisição).
 * Se vier cheio, os lotes seguintes são pedidos em ondas paralelas, em vez de
 * um de cada vez: o tempo total deixa de ser a soma de todas as idas e voltas.
 * A ordem do resultado é sempre a ordem dos lotes.
 */
export const TAMANHO_LOTE = 1000;
export const LOTES_EM_PARALELO = 4;

type Consulta = (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>;

export async function todasAsLinhas<T>(consulta: Consulta): Promise<T[]> {
  const out: T[] = [];

  const primeiro = await consulta(0, TAMANHO_LOTE - 1);
  if (primeiro.error) throw primeiro.error;
  const lotePrimeiro = (primeiro.data || []) as T[];
  out.push(...lotePrimeiro);
  if (lotePrimeiro.length < TAMANHO_LOTE) return out;

  for (let inicio = 1; ; inicio += LOTES_EM_PARALELO) {
    const onda = await Promise.all(
      Array.from({ length: LOTES_EM_PARALELO }, (_, k) => {
        const de = (inicio + k) * TAMANHO_LOTE;
        return consulta(de, de + TAMANHO_LOTE - 1);
      }),
    );
    for (const { error } of onda) {
      if (error) throw error;
    }
    for (const { data } of onda) {
      const lote = (data || []) as T[];
      out.push(...lote);
      if (lote.length < TAMANHO_LOTE) return out;
    }
  }
}
