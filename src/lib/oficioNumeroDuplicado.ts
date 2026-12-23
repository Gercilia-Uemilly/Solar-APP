export interface NumeroEmUso {
  id: string;
}

interface OficioOriginal extends NumeroEmUso {
  numero: string | null;
  created_at: string;
}

/**
 * Procura outro ofício ativo (não excluído, não cancelado) com o mesmo número.
 * `query` é injetada para facilitar o teste.
 */
export async function acharOficioComNumero(
  numero: string | null | undefined,
  ignorarId: string | null,
  query: (numero: string) => Promise<NumeroEmUso[]>,
  original?: OficioOriginal,
): Promise<NumeroEmUso | null> {
  const n = (numero ?? "").trim();
  if (!n) return null;
  // O índice de unicidade preserva duplicados anteriores a 15/12/2026.
  // Editar esses documentos sem trocar o número deve continuar permitido.
  if (
    ignorarId && original?.id === ignorarId &&
    original.numero === numero &&
    Date.parse(original.created_at) < Date.parse("2026-12-15T00:00:00Z")
  ) return null;
  const rows = await query(n);
  return rows.find((r) => r.id !== ignorarId) ?? null;
}
