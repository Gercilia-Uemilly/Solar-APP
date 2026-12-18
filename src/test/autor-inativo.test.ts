import { describe, it, expect } from "vitest";
import { isAutorInativo, mapaDePerfis } from "@/lib/autorInativo";

describe("isAutorInativo", () => {
  const perfis = mapaDePerfis([
    { id: "ativa", active: true },
    { id: "desativada", active: false },
    { id: "sem-marca", active: null },
  ]);

  it("marca quem foi desativado", () => {
    expect(isAutorInativo("desativada", perfis)).toBe(true);
  });

  it("marca quem não tem mais perfil", () => {
    expect(isAutorInativo("apagada", perfis)).toBe(true);
  });

  it("não marca quem está ativo ou sem marca", () => {
    expect(isAutorInativo("ativa", perfis)).toBe(false);
    expect(isAutorInativo("sem-marca", perfis)).toBe(false);
  });

  it("não marca ninguém enquanto os perfis não carregaram", () => {
    expect(isAutorInativo("apagada", null)).toBe(false);
    expect(isAutorInativo(null, perfis)).toBe(false);
  });
});
