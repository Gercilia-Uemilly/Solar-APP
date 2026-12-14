export interface NumeroEmUso {
  id: string;
}

/**
 * Procura outro ofício ativo (não excluído, não cancelado) com o mesmo número.
 * `query` é injetada para facilitar o teste.
 */
export async function acharOficioComNumero(
  numero: string | null | undefined,
  ignorarId: string | null,
  query: (numero: string) => Promise<NumeroEmUso[]>,
): Promise<NumeroEmUso | null> {
  const n = (numero ?? "").trim();
  if (!n) return null;
  const rows = await query(n);
  return rows.find((r) => r.id !== ignorarId) ?? null;
}
