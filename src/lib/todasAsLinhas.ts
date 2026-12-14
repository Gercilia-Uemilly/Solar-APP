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
export const LOTES_EM_PARALELO = 2;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const TENTATIVAS_EXTRAS = 2;
export const ESPERA_ENTRE_TENTATIVAS_MS = 100;

type Consulta = (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>;

// Um lote que falha (ex.: tempo esgotado no banco) é refeito sozinho e, se continuar
// falhando, dividido ao meio: um trecho pesado não derruba a lista inteira.
const TAMANHO_MINIMO_DIVISAO = 25;

async function lerLote(consulta: Consulta, de: number, ate: number): Promise<{ data: unknown; error: unknown }> {
  let r = await consulta(de, ate);
  for (let t = 0; r.error && t < TENTATIVAS_EXTRAS; t++) {
    await espera(ESPERA_ENTRE_TENTATIVAS_MS * (t + 1));
    r = await consulta(de, ate);
  }
  if (!r.error) return r;

  const total = ate - de + 1;
  if (total <= TAMANHO_MINIMO_DIVISAO) return r;
  const meio = de + Math.floor(total / 2) - 1;
  const a = await lerLote(consulta, de, meio);
  if (a.error) return a;
  const b = await lerLote(consulta, meio + 1, ate);
  if (b.error) return b;
  return { data: [...((a.data as unknown[]) || []), ...((b.data as unknown[]) || [])], error: null };
}

export async function todasAsLinhas<T>(consulta: Consulta, tamanho: number = TAMANHO_LOTE): Promise<T[]> {
  const out: T[] = [];

  const primeiro = await lerLote(consulta, 0, tamanho - 1);
  if (primeiro.error) throw primeiro.error;
  const lotePrimeiro = (primeiro.data || []) as T[];
  out.push(...lotePrimeiro);
  if (lotePrimeiro.length < tamanho) return out;

  for (let inicio = 1; ; inicio += LOTES_EM_PARALELO) {
    const onda = await Promise.all(
      Array.from({ length: LOTES_EM_PARALELO }, async (_, k) => {
        const de = (inicio + k) * tamanho;
        const ate = de + tamanho - 1;
        return lerLote(consulta, de, ate);
      }),
    );
    for (const { error } of onda) {
      if (error) throw error;
    }
    for (const { data } of onda) {
      const lote = (data || []) as T[];
      out.push(...lote);
      if (lote.length < tamanho) return out;
    }
  }
}
