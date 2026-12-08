import { beforeEach, describe, expect, it } from "vitest";
import type { OficioRow } from "@/lib/oficioUtils";
import {
  OFICIOS_CACHE_TTL_MS,
  clearOficiosCache,
  handleOficiosAuthEvent,
  isOficiosCacheFresh,
  readOficiosCache,
  syncOficiosCacheRows,
  writeOficiosCache,
} from "@/lib/oficiosListCache";

const linha = (id: string) => ({ id }) as unknown as OficioRow;

describe("cache da lista de ofícios", () => {
  beforeEach(() => {
    handleOficiosAuthEvent("SIGNED_OUT", null);
    clearOficiosCache();
  });

  it("começa vazio e não é considerado fresco", () => {
    expect(readOficiosCache()).toBeNull();
    expect(isOficiosCacheFresh()).toBe(false);
  });

  it("fica fresco dentro da janela e velho depois dela", () => {
    writeOficiosCache([linha("a")], 1_000);
    expect(isOficiosCacheFresh(1_000 + OFICIOS_CACHE_TTL_MS - 1)).toBe(true);
    expect(isOficiosCacheFresh(1_000 + OFICIOS_CACHE_TTL_MS)).toBe(false);
  });

  it("sincronizar as linhas (realtime/edição) não renova a validade", () => {
    writeOficiosCache([linha("a")], 1_000);
    syncOficiosCacheRows([linha("a"), linha("b")]);
    expect(readOficiosCache()?.rows).toHaveLength(2);
    expect(readOficiosCache()?.fetchedAt).toBe(1_000);
  });

  it("sincronizar sem cache não cria cache", () => {
    syncOficiosCacheRows([linha("a")]);
    expect(readOficiosCache()).toBeNull();
  });

  it("sair da conta descarta o cache", () => {
    handleOficiosAuthEvent("SIGNED_IN", "user-a");
    writeOficiosCache([linha("a")]);
    handleOficiosAuthEvent("SIGNED_OUT", null);
    expect(readOficiosCache()).toBeNull();
  });

  it("trocar de usuário descarta a lista do usuário anterior", () => {
    handleOficiosAuthEvent("SIGNED_IN", "user-a");
    writeOficiosCache([linha("a")]);
    handleOficiosAuthEvent("SIGNED_IN", "user-b");
    expect(readOficiosCache()).toBeNull();
  });

  it("renovar a sessão do mesmo usuário mantém o cache", () => {
    handleOficiosAuthEvent("SIGNED_IN", "user-a");
    writeOficiosCache([linha("a")]);
    handleOficiosAuthEvent("TOKEN_REFRESHED", "user-a");
    handleOficiosAuthEvent("SIGNED_IN", "user-a");
    expect(readOficiosCache()?.rows).toHaveLength(1);
  });
});
