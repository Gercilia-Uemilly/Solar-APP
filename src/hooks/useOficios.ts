import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { OficioRow } from "@/lib/oficioUtils";
import { todasAsLinhas } from "@/lib/todasAsLinhas";
import {
  handleOficiosAuthEvent,
  isOficiosCacheFresh,
  readOficiosCache,
  syncOficiosCacheRows,
  writeOficiosCache,
} from "@/lib/oficiosListCache";

const LOTE_LISTA_OFICIOS = 250;

// Registrado uma vez: descarta o cache ao sair da conta ou trocar de usuário.
supabase.auth.onAuthStateChange((event, session) => {
  handleOficiosAuthEvent(event, session?.user?.id ?? null);
});

/**
 * Shared hook for fetching oficios with Supabase Realtime sync.
 * All pages using oficios get automatic live updates across devices/users.
 */
export function useOficios() {
  // Se outra tela já baixou a lista há pouco, começa com ela (sem skeleton).
  const [oficios, setOficios] = useState<OficioRow[]>(() => readOficiosCache()?.rows ?? []);
  const [loading, setLoading] = useState(() => readOficiosCache() === null);
  const isMounted = useRef(true);
  const lastFetchRef = useRef<number>(readOficiosCache()?.fetchedAt ?? 0);
  // Só espelha no cache depois que a lista é real (não o [] inicial).
  const hydratedRef = useRef(readOficiosCache() !== null);
  const falhasRef = useRef(0);

  const fetchOficios = useCallback(async () => {
    // Com lista já na tela, atualiza em segundo plano, sem trocar por skeleton.
    if (!hydratedRef.current) setLoading(true);
    lastFetchRef.current = Date.now();
    try {
      const data = await todasAsLinhas<OficioRow>((de, ate) =>
        supabase
          .from("oficios")
          .select("*")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(de, ate),
        // Lotes menores: cada consulta é mais leve e não estoura o tempo do banco.
        LOTE_LISTA_OFICIOS,
      );
      writeOficiosCache(data);
      hydratedRef.current = true;
      if (isMounted.current) setOficios(data);
    } catch (e) {
      console.error("Erro ao carregar ofícios", e);
      // Falhou e a tela está sem lista: tenta de novo sozinho em alguns segundos.
      if (!hydratedRef.current && isMounted.current && falhasRef.current < 3) {
        falhasRef.current += 1;
        lastFetchRef.current = 0;
        setTimeout(() => { if (isMounted.current && !hydratedRef.current) fetchOficios(); }, 4000);
      }
    }
    if (isMounted.current && (hydratedRef.current || falhasRef.current >= 3)) setLoading(false);
  }, []);

  useEffect(() => {
    isMounted.current = true;
    // Cache fresco: não baixa tudo de novo ao trocar de tela.
    if (!isOficiosCacheFresh()) fetchOficios();

    // Realtime subscription
    const channel = supabase
      .channel("oficios-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "oficios" },
        (payload) => {
          if (!isMounted.current) return;

          const { eventType, new: newRow, old: oldRow } = payload;

          setOficios((prev) => {
            if (eventType === "INSERT") {
              const row = newRow as OficioRow;
              if (row.deleted_at) return prev;
              // Avoid duplicates
              if (prev.some((o) => o.id === row.id)) return prev;
              return [row, ...prev];
            }

            if (eventType === "UPDATE") {
              const row = newRow as OficioRow;
              // If soft-deleted, remove from list
              if (row.deleted_at) {
                return prev.filter((o) => o.id !== row.id);
              }
              // Update in place
              const exists = prev.some((o) => o.id === row.id);
              if (exists) {
                return prev.map((o) => (o.id === row.id ? row : o));
              }
              // Was un-deleted — add back
              return [row, ...prev];
            }

            if (eventType === "DELETE") {
              const id = (oldRow as any)?.id;
              if (id) return prev.filter((o) => o.id !== id);
            }

            return prev;
          });
        }
      )
      .subscribe();

    // Refetch on window focus (throttled — realtime already keeps us in sync,
    // and the full list is ~1MB so refetching on every focus is expensive)
    const handleFocus = () => {
      if (!isMounted.current) return;
      const now = Date.now();
      if (now - lastFetchRef.current < 10000) return;
      lastFetchRef.current = now;
      fetchOficios();
    };
    window.addEventListener("focus", handleFocus);
    const handleVisibility = () => {
      if (document.hidden) return;
      handleFocus();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      isMounted.current = false;
      supabase.removeChannel(channel);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchOficios]);

  // Mantém o cache igual à lista da tela (realtime e edições otimistas).
  useEffect(() => {
    if (hydratedRef.current) syncOficiosCacheRows(oficios);
  }, [oficios]);

  /** Optimistic update: immediately apply a change locally */
  const optimisticUpdate = useCallback(
    (id: string, fields: Partial<OficioRow>) => {
      setOficios((prev) =>
        prev.map((o) => (o.id === id ? { ...o, ...fields } : o))
      );
    },
    []
  );

  /** Optimistic add: immediately show a new oficio */
  const optimisticAdd = useCallback((oficio: OficioRow) => {
    setOficios((prev) => {
      if (prev.some((o) => o.id === oficio.id)) return prev;
      return [oficio, ...prev];
    });
  }, []);

  /** Optimistic remove */
  const optimisticRemove = useCallback((id: string) => {
    setOficios((prev) => prev.filter((o) => o.id !== id));
  }, []);

  return {
    oficios,
    setOficios,
    loading,
    fetchOficios,
    optimisticUpdate,
    optimisticAdd,
    optimisticRemove,
  };
}
