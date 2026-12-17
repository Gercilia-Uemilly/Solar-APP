import { describe, it, expect } from "vitest";
import { exigeEndereco, faltaEndereco } from "@/lib/enderecoObrigatorio";

describe("endereço obrigatório", () => {
  it("exige para limpeza de lote em Serviços Urbanos", () => {
    expect(exigeEndereco("Serviços Urbanos", "Limpeza de lote com infestação de ratos")).toBe(true);
  });
  it("exige por palavra mesmo sem secretaria", () => {
    expect(exigeEndereco("", "tapa buraco na rua")).toBe(true);
  });
  it("não exige para vaga em escola ou informação de saúde", () => {
    expect(exigeEndereco("Educação", "Falta de vaga na escola municipal")).toBe(false);
    expect(exigeEndereco("Saúde", "Esclarecimento sobre contrato com clínica")).toBe(false);
  });
  it("falta endereço quando exige e não há endereço nem local", () => {
    expect(faltaEndereco("Serviços Urbanos", "", "", "limpeza de lote")).toBe(true);
    expect(faltaEndereco("Serviços Urbanos", "  ", undefined, "limpeza de lote")).toBe(true);
  });
  it("não falta quando há endereço ou ponto de referência", () => {
    expect(faltaEndereco("Serviços Urbanos", "Rua A, 10", "", "limpeza de lote")).toBe(false);
    expect(faltaEndereco("Serviços Urbanos", "", "em frente à escola Y", "limpeza de lote")).toBe(false);
  });
  it("não pede endereço quando o tipo não exige", () => {
    expect(faltaEndereco("Saúde", "", "", "esclarecimento sobre contrato")).toBe(false);
  });
});
