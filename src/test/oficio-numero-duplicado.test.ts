import { describe, it, expect } from "vitest";
import { acharOficioComNumero } from "@/lib/oficioNumeroDuplicado";

describe("acharOficioComNumero", () => {
  it("ignora número vazio sem consultar", async () => {
    let chamou = false;
    const r = await acharOficioComNumero("  ", null, async () => { chamou = true; return []; });
    expect(r).toBeNull();
    expect(chamou).toBe(false);
  });
  it("acha outro ofício com o mesmo número", async () => {
    const r = await acharOficioComNumero("Ofício GVF n° 1/2026", null, async () => [{ id: "a" }]);
    expect(r).toEqual({ id: "a" });
  });
  it("não conta o próprio ofício em edição", async () => {
    const r = await acharOficioComNumero("x", "a", async () => [{ id: "a" }]);
    expect(r).toBeNull();
  });
  it("sem conflito retorna null", async () => {
    expect(await acharOficioComNumero("x", null, async () => [])).toBeNull();
  });
  it("permite editar duplicado antigo mantendo o número original", async () => {
    let consultou = false;
    const r = await acharOficioComNumero("x", "a", async () => {
      consultou = true;
      return [{ id: "b" }];
    }, { id: "a", numero: "x", created_at: "2026-12-14T23:59:59Z" });
    expect(r).toBeNull();
    expect(consultou).toBe(false);
  });
  it("bloqueia troca de número antigo para outro já utilizado", async () => {
    expect(await acharOficioComNumero("y", "a", async () => [{ id: "b" }],
      { id: "a", numero: "x", created_at: "2026-12-14T23:59:59Z" })).toEqual({ id: "b" });
  });
  it.each(["2026-12-15T00:00:00Z", "2026-12-16T00:00:00Z", "inválida"])(
    "mantém verificação em registros novos ou data inválida: %s", async (created_at) => {
      expect(await acharOficioComNumero("x", "a", async () => [{ id: "b" }],
        { id: "a", numero: "x", created_at })).toEqual({ id: "b" });
    },
  );
  it("não libera criação de duplicado mesmo recebendo registro antigo", async () => {
    expect(await acharOficioComNumero("x", null, async () => [{ id: "b" }],
      { id: "a", numero: "x", created_at: "2026-12-14T00:00:00Z" })).toEqual({ id: "b" });
  });
  it("não usa a exceção de um documento diferente", async () => {
    expect(await acharOficioComNumero("x", "c", async () => [{ id: "b" }],
      { id: "a", numero: "x", created_at: "2026-12-14T00:00:00Z" })).toEqual({ id: "b" });
  });
});
