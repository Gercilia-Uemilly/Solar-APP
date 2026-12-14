import { describe, it, expect } from "vitest";
import { todasAsLinhas } from "@/lib/todasAsLinhas";

const bancoDe = (n: number) => Array.from({ length: n }, (_, i) => ({ n: i }));

const consultaSobre = (banco: { n: number }[], chamadas?: Array<[number, number]>) =>
  async (de: number, ate: number) => {
    chamadas?.push([de, ate]);
    return { data: banco.slice(de, Math.min(ate + 1, de + 1000)), error: null };
  };

describe("todasAsLinhas", () => {
  it("traz os 1602 registros mesmo com limite de 1000 por consulta", async () => {
    const linhas = await todasAsLinhas<{ n: number }>(consultaSobre(bancoDe(1602)));
    expect(linhas).toHaveLength(1602);
    expect(linhas[1006].n).toBe(1006);
  });

  it("mantém a ordem original com vários lotes em paralelo", async () => {
    const linhas = await todasAsLinhas<{ n: number }>(consultaSobre(bancoDe(9500)));
    expect(linhas).toHaveLength(9500);
    expect(linhas.every((l, i) => l.n === i)).toBe(true);
  });

  it("lista pequena faz uma única requisição", async () => {
    const chamadas: Array<[number, number]> = [];
    const linhas = await todasAsLinhas<{ n: number }>(consultaSobre(bancoDe(37), chamadas));
    expect(linhas).toHaveLength(37);
    expect(chamadas).toEqual([[0, 999]]);
  });

  it("lista com exatamente 1000 linhas termina sem duplicar nem perder", async () => {
    const linhas = await todasAsLinhas<{ n: number }>(consultaSobre(bancoDe(1000)));
    expect(linhas).toHaveLength(1000);
  });

  it("lista vazia devolve vazio", async () => {
    expect(await todasAsLinhas(consultaSobre([]))).toEqual([]);
  });

  it("pede os lotes seguintes ao primeiro em paralelo (ondas de 2)", async () => {
    let emAndamento = 0;
    let picoSimultaneo = 0;
    const banco = bancoDe(7200);
    const linhas = await todasAsLinhas<{ n: number }>(async (de, ate) => {
      emAndamento++;
      picoSimultaneo = Math.max(picoSimultaneo, emAndamento);
      await new Promise((r) => setTimeout(r, 5));
      emAndamento--;
      return { data: banco.slice(de, Math.min(ate + 1, de + 1000)), error: null };
    });
    expect(linhas).toHaveLength(7200);
    expect(picoSimultaneo).toBe(2);
  });

  it("propaga o erro de qualquer lote", async () => {
    const erro = new Error("falhou");
    await expect(
      todasAsLinhas(async (de) => ({
        data: de === 0 ? bancoDe(1000) : null,
        error: de === 2000 ? erro : null,
      })),
    ).rejects.toBe(erro);
  });

  it("refaz um lote que falhou uma vez e segue", async () => {
    const banco = bancoDe(2500);
    let falhou = false;
    const linhas = await todasAsLinhas<{ n: number }>(async (de, ate) => {
      if (de === 1000 && !falhou) {
        falhou = true;
        return { data: null, error: new Error("timeout") };
      }
      return { data: banco.slice(de, Math.min(ate + 1, de + 1000)), error: null };
    });
    expect(linhas).toHaveLength(2500);
    expect(falhou).toBe(true);
  });

  it("aceita lotes menores e mantém ordem e total", async () => {
    const banco = bancoDe(1030);
    const chamadas: Array<[number, number]> = [];
    const linhas = await todasAsLinhas<{ n: number }>(async (de, ate) => {
      chamadas.push([de, ate]);
      return { data: banco.slice(de, ate + 1), error: null };
    }, 250);
    expect(linhas).toHaveLength(1030);
    expect(linhas.every((l, i) => l.n === i)).toBe(true);
    expect(chamadas[0]).toEqual([0, 249]);
  });

  it("divide ao meio um trecho que sempre falha e recupera o resto", async () => {
    const banco = bancoDe(600);
    const linhas = await todasAsLinhas<{ n: number }>(async (de, ate) => {
      // falha enquanto o pedido incluir a linha 300 e tiver mais de 25 linhas
      if (de <= 300 && ate >= 300 && ate - de + 1 > 25) return { data: null, error: new Error("timeout") };
      return { data: banco.slice(de, ate + 1), error: null };
    }, 250);
    expect(linhas).toHaveLength(600);
    expect(linhas.every((l, i) => l.n === i)).toBe(true);
  });
});
