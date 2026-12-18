import { describe, it, expect } from "vitest";
import { exigeEndereco, faltaEndereco } from "@/lib/enderecoObrigatorio";
import {
  enderecoNoTexto,
  faltaEnderecoOficioWhatsApp,
  mensagemFaltaEndereco,
} from "../../supabase/functions/_shared/enderecoObrigatorio";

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

describe("ofício do WhatsApp sem endereço (Issue #33)", () => {
  const lote2298 = {
    secretaria_identificada: "Serviços Urbanos",
    assunto: "Limpeza de lote",
    conteudo:
      "Solicito a limpeza do lote em frente à casa da pessoa, com mato alto e ratos, " +
      "conforme registro realizado em 11/11/2026, às 16:41",
  };

  it("barra o caso do ofício 2298", () => {
    expect(faltaEnderecoOficioWhatsApp(lote2298)).toBe(true);
  });
  it("trata 'casa da pessoa' e 'no local indicado' como sem endereço", () => {
    expect(faltaEnderecoOficioWhatsApp({ ...lote2298, local_demanda: "em frente à casa da pessoa" })).toBe(true);
    expect(faltaEnderecoOficioWhatsApp({ ...lote2298, endereco_completo: "no local indicado" })).toBe(true);
  });
  it("gera quando o endereço vem no campo ou no texto", () => {
    expect(faltaEnderecoOficioWhatsApp({ ...lote2298, endereco_completo: "Rua Bernardo Guimarães, 500" })).toBe(false);
    expect(
      faltaEnderecoOficioWhatsApp({ assunto: "Limpeza de lote", conteudo: "lote com mato na Rua das Andorinhas" }),
    ).toBe(false);
    expect(faltaEnderecoOficioWhatsApp({ assunto: "Lote", conteudo: "lote na rua joão pinheiro, 45 bairro centro" })).toBe(
      false,
    );
  });
  it("ponto de referência sem nome de rua não basta mais", () => {
    expect(
      faltaEnderecoOficioWhatsApp({ assunto: "Tapa buraco", conteudo: "buraco em frente à Escola Messias Pedreiro" }),
    ).toBe(true);
    expect(
      faltaEnderecoOficioWhatsApp({
        assunto: "Tapa buraco",
        conteudo: "buraco na Avenida Rondon Pacheco, em frente à Escola Messias Pedreiro, bairro Tibery",
      }),
    ).toBe(false);
  });
  it("não aceita referência vaga no texto", () => {
    expect(faltaEnderecoOficioWhatsApp({ assunto: "Tapa buraco", conteudo: "buraco na rua da minha casa desde 2025" })).toBe(
      true,
    );
    expect(faltaEnderecoOficioWhatsApp({ assunto: "Poda", conteudo: "poda da árvore, contato 99999-8888" })).toBe(true);
  });
  it("não exige endereço para pedido social de pessoa em situação de rua", () => {
    expect(exigeEndereco("Desenvolvimento Social", "pessoa em situação de rua precisa de abrigo")).toBe(false);
  });
  it("não exige endereço para vaga em escola", () => {
    expect(
      faltaEnderecoOficioWhatsApp({
        secretaria_identificada: "Educação",
        assunto: "Vaga em escola",
        conteudo: "Mãe pede vaga para o filho de 5 anos na escola municipal do bairro",
      }),
    ).toBe(false);
  });
  it("barra o 2592: local inventado sem rua (Issue do 18/12)", () => {
    expect(
      faltaEnderecoOficioWhatsApp({
        secretaria_identificada: "Secretaria Municipal de Serviços Urbanos",
        assunto: "Mato alto e acúmulo de lixo em terreno",
        local_demanda: "um terreno na frente da casa da Emily",
        endereco_completo: "um terreno na frente da casa da Emily",
        conteudo: "Segundo a moradora, um terreno na frente da casa da Emily está com mato alto e lixo.",
      }),
    ).toBe(true);
  });
  it("barra endereço sem nome de rua, como o do 2573", () => {
    expect(
      faltaEnderecoOficioWhatsApp({
        secretaria_identificada: "Serviços Urbanos",
        assunto: "Terreno baldio",
        local_demanda: "ao lado da casa 325 CAS1 - Canaã",
        conteudo: "terreno baldio ao lado da casa 325 CAS1, no bairro Canaã",
      }),
    ).toBe(true);
    expect(faltaEnderecoOficioWhatsApp({ assunto: "Lote", local_demanda: "não informado", conteudo: "lote sujo" })).toBe(true);
  });
  it("gera com rua, número de rua ou CEP", () => {
    expect(faltaEnderecoOficioWhatsApp({ assunto: "Lote", local_demanda: "Rua das Acácias, 120 - Canaã" })).toBe(false);
    expect(faltaEnderecoOficioWhatsApp({ assunto: "Lote", local_demanda: "Rua 10, 45 - Morumbi" })).toBe(false);
    expect(faltaEnderecoOficioWhatsApp({ assunto: "Lote", conteudo: "lote sujo, CEP 38400-123" })).toBe(false);
  });
  it("monta o aviso para a linha do operador", () => {
    const msg = mensagemFaltaEndereco("Limpeza de lote", "005321");
    expect(msg).toContain("NÃO gerado");
    expect(msg).toContain("Assunto: Limpeza de lote");
    expect(msg).toContain("Contato: 005321");
    expect(enderecoNoTexto("pedido via WhatsApp")).toBe(false);
  });
});
