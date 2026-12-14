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
});
