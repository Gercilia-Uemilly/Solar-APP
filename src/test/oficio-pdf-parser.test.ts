import { describe, it, expect } from "vitest";
import { lerOficio, statusDaPasta, numeroDoNomeArquivo } from "../../supabase/functions/_shared/oficioPdfParser";

const TEXTO = `1

Ofício GVF nº 2551/2026

Uberlândia, 10 de dezembro de 2026.

À Senhora LÍVIA MENDES DE PAULA Secretária Municipal de Gestão Estratégica Prefeitura Municipal de Uberlândia

Assunto: Concorrência Pública nº 424/2026 – naming rights do Teatro Municipal.
Registro da reunião.

Senhora Secretária,`;

describe("lerOficio", () => {
  it("extrai número, data, destinatário e assunto", () => {
    const r = lerOficio(TEXTO, "x.pdf")!;
    expect(r.numero).toBe("Ofício GVF n° 2551/2026");
    expect(r.data).toBe("2026-12-10");
    expect(r.destinatario).toContain("LÍVIA MENDES DE PAULA");
    expect(r.assunto).toBe("Concorrência Pública nº 424/2026 – naming rights do Teatro Municipal. Registro da reunião.");
  });
  it("usa o nome do arquivo quando o texto não tem número", () => {
    const r = lerOficio("texto sem cabeçalho", "2253-2026 R13081.pdf")!;
    expect(r.n).toBe(2253);
    expect(r.ano).toBe(2026);
    expect(r.assunto).toContain("Sem assunto");
  });
  it("retorna null sem número em lugar nenhum", () => {
    expect(lerOficio("nada", "foto.pdf")).toBeNull();
  });
  it("lê número do nome Oficio_GVF_2551-2026_...", () => {
    expect(numeroDoNomeArquivo("Oficio_GVF_2551-2026_naming.pdf")).toEqual({ n: 2551, ano: 2026 });
  });
  it("mapeia pasta para status", () => {
    expect(statusDaPasta("2026 - Ofícios impressos")).toBe("Impresso");
    expect(statusDaPasta("2026 - Ofícios protocolados ")).toBe("Protocolado");
    expect(statusDaPasta("2026 - Ofícios Respondidos")).toBe("Respondido");
    expect(statusDaPasta("Outra")).toBeNull();
  });
});
