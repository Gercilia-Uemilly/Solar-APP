import { describe, it, expect } from "vitest";
import { removerRegistroTecnicoInterno as r } from "../../supabase/functions/_shared/analisarDemanda";

describe("removerRegistroTecnicoInterno", () => {
  it("remove 'conforme registro realizado em ... às ...' sem deixar 'conforme' sobrando", () => {
    const out = r("<p>solicitar a limpeza de <strong>lote</strong> na Rua A, conforme registro realizado em 11/11/2026, às 16:41.</p>");
    expect(out).toBe("<p>solicitar a limpeza de <strong>lote</strong> na Rua A.</p>");
  });
  it("troca 'casa da pessoa' por 'no local indicado'", () => {
    const out = r("<p>limpeza de lote em frente à casa da pessoa.</p>");
    expect(out).toBe("<p>limpeza de lote no local indicado.</p>");
  });
  it("não mexe em data que é fato do relato", () => {
    const t = "<p>O ônibus atrasou em 10/11/2026 por duas horas.</p>";
    expect(r(t)).toBe(t);
  });
});
