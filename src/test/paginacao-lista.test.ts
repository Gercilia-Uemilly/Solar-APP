import { describe, expect, it } from "vitest";
import { itensDaPagina, paginaEfetiva } from "@/lib/paginacaoLista";

describe("paginaEfetiva", () => {
  it("volta para a página 1 quando a busca encolhe a lista", () => {
    // estava na página 3 e a busca achou só 1 ofício (1 página no total)
    expect(paginaEfetiva(3, 1)).toBe(1);
  });

  it("mantém a página enquanto ela existe", () => {
    expect(paginaEfetiva(3, 10)).toBe(3);
  });

  it("não deixa página menor que 1", () => {
    expect(paginaEfetiva(0, 5)).toBe(1);
  });
});

describe("itensDaPagina", () => {
  it("mostra o único resultado da busca em vez de tela vazia", () => {
    expect(itensDaPagina(["2572/2026"], 3, 50)).toEqual(["2572/2026"]);
  });

  it("recorta a página pedida quando ela existe", () => {
    const itens = Array.from({ length: 120 }, (_, i) => i + 1);
    expect(itensDaPagina(itens, 3, 50)).toEqual(Array.from({ length: 20 }, (_, i) => 101 + i));
  });
});
