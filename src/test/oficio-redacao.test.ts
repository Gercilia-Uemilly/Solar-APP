import { describe, expect, it } from "vitest";
import { prepararConteudoRedacao } from "../../supabase/functions/generate-oficio/redacao";

describe("Fidelidade da entrada na redação de ofícios", () => {
  it("envia integralmente texto elaborado, inclusive os argumentos finais", () => {
    const descricao = "Histórico detalhado da manutenção e justificativa do pedido. ".repeat(180)
      + "Ao final, solicita-se vistoria e apresentação do cronograma de execução.";
    const prompt = prepararConteudoRedacao(descricao);
    expect(prompt).toContain(descricao);
    expect(prompt).toContain("Ao final, solicita-se vistoria e apresentação do cronograma de execução.");
  });

  it("destaca todas as perguntas, inclusive várias na mesma linha", () => {
    const prompt = prepararConteudoRedacao("Qual o prazo de execução? Há previsão orçamentária?\nQual setor acompanha o pedido?");
    expect(prompt).toContain("PERGUNTAS EXPLÍCITAS A PRESERVAR (3)");
    expect(prompt).toContain("1. Qual o prazo de execução?");
    expect(prompt).toContain("2. Há previsão orçamentária?");
    expect(prompt).toContain("3. Qual setor acompanha o pedido?");
  });

  it("preserva perguntas numeradas recebidas em parágrafos HTML", () => {
    const prompt = prepararConteudoRedacao("<p>1. Qual o prazo?</p><p>2. Qual o custo?</p>");
    expect(prompt).toContain("PERGUNTAS EXPLÍCITAS A PRESERVAR (2)");
    expect(prompt).toContain("1. Qual o prazo?");
    expect(prompt).toContain("2. Qual o custo?");
  });

  it("não inventa perguntas quando recebe somente um pedido de esclarecimento indireto", () => {
    const descricao = "Solicito que seja informado o prazo previsto e a justificativa para o atraso.";
    const prompt = prepararConteudoRedacao(descricao);
    expect(prompt).toContain(descricao);
    expect(prompt).not.toContain("PERGUNTAS EXPLÍCITAS A PRESERVAR");
    expect(prompt).toContain("Preserve também pedidos de esclarecimento e perguntas indiretas");
  });
});