import { describe, it, expect } from "vitest";
import { ehOficioDeSaude, temTermoAnexado } from "@/lib/termoAutorizacao";

describe("termo de autorização", () => {
  it("detecta Saúde e HC", () => {
    expect(ehOficioDeSaude("Saúde")).toBe(true);
    expect(ehOficioDeSaude("", "Ilmo(a). Sr(a). Secretário(a) Municipal de Saúde")).toBe(true);
    expect(ehOficioDeSaude("Hospital de Clínicas da UFU")).toBe(true);
    expect(ehOficioDeSaude("Solicitação ao HC")).toBe(true);
  });
  it("não marca outras áreas", () => {
    expect(ehOficioDeSaude("Serviços Urbanos", "tapa buraco")).toBe(false);
    expect(ehOficioDeSaude(null, undefined)).toBe(false);
  });
  it("reconhece termo anexado pelo nome", () => {
    expect(temTermoAnexado([{ nome: "Termo assinado - Maria.pdf" }])).toBe(true);
    expect(temTermoAnexado([{ nome: "foto.jpg" }])).toBe(false);
    expect(temTermoAnexado([])).toBe(false);
  });
});
