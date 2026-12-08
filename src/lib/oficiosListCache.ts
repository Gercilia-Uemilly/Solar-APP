import type { OficioRow } from "@/lib/oficioUtils";

/**
 * Cache em memória da lista de ofícios, compartilhado entre as telas.
 *
 * A lista inteira (com o texto de todos os ofícios) é pesada. Antes, cada tela
 * que abria baixava tudo de novo. Agora a segunda tela dentro da janela de
 * validade mostra a lista na hora, e só atualiza em segundo plano quando os
 * dados estão velhos. O cache é descartado ao sair da conta ou trocar de usuário.
 */
export const OFICIOS_CACHE_TTL_MS = 30_000;

interface CacheEntry {
  rows: OficioRow[];
  fetchedAt: number;
  ownerId: string | null;
}

let entry: CacheEntry | null = null;
let currentUserId: string | null = null;

export function readOficiosCache(): CacheEntry | null {
  return entry;
}

export function isOficiosCacheFresh(now: number = Date.now()): boolean {
  return !!entry && now - entry.fetchedAt < OFICIOS_CACHE_TTL_MS;
}

/** Guarda o resultado de um download completo. */
export function writeOficiosCache(rows: OficioRow[], now: number = Date.now()): void {
  entry = { rows, fetchedAt: now, ownerId: currentUserId };
}

/** Mantém as linhas em dia (realtime, edição otimista) sem renovar a validade. */
export function syncOficiosCacheRows(rows: OficioRow[]): void {
  if (entry) entry = { ...entry, rows };
}

export function clearOficiosCache(): void {
  entry = null;
}

/** Reage a eventos de login/logout para nunca mostrar a lista de outro usuário. */
export function handleOficiosAuthEvent(event: string, userId: string | null): void {
  if (event === "SIGNED_OUT") {
    currentUserId = null;
    entry = null;
    return;
  }
  if (userId && userId !== currentUserId) {
    if (entry && entry.ownerId !== userId) entry = null;
    currentUserId = userId;
  }
}
