import { describe, expect, it } from "vitest";
import type { OficioRow } from "@/lib/oficioUtils";
import { buildDuplicateMap, createDuplicateLookup } from "@/lib/duplicateDetection";

const secretarias = ["Trânsito", "Obras", "Saúde", "Educação"];
const bairros = ["Centro", "Santa Mônica", "Custódio Pereira", "Tibery", "Luizote"];
const assuntos = ["Tapa buraco", "Poda de árvore", "Sinalização de trânsito", "Iluminação pública"];

// Gerador determinístico simples (sem depender de Math.random).
function fabrica(n: number): OficioRow[] {
  let seed = 7;
  const r = (max: number) => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed % max;
  };
  return Array.from({ length: n }, (_, i) => ({
    id: `id-${i}`,
    deleted_at: i % 17 === 0 ? "2026-01-01T00:00:00Z" : null,
    endereco_completo: `Rua ${r(30)} número ${r(5)}`,
    local_demanda: null,
    bairro: bairros[r(bairros.length)],
    secretaria_identificada: secretarias[r(secretarias.length)],
    solicitante: `Pessoa ${r(40)}`,
    contato_solicitante: `3499${String(r(30)).padStart(7, "0")}`,
    assunto: `${assuntos[r(assuntos.length)]} na rua ${r(10)}`,
  })) as unknown as OficioRow[];
}

describe("createDuplicateLookup", () => {
  const dados = fabrica(300);

  it("dá o mesmo resultado do mapa completo para todos os ofícios", () => {
    const mapa = buildDuplicateMap(dados);
    const lookup = createDuplicateLookup(dados);
    for (const o of dados) {
      const esperado = mapa.get(o.id);
      const obtido = lookup.get(o.id);
      expect(obtido?.map((m) => [m.oficio.id, m.score, m.reasons])).toEqual(
        esperado?.map((m) => [m.oficio.id, m.score, m.reasons]),
      );
    }
    expect(mapa.size).toBeGreaterThan(0);
  });

  it("não calcula nada até alguém perguntar e guarda a resposta", () => {
    const lookup = createDuplicateLookup(dados);
    const alvo = dados.find((o) => !o.deleted_at)!;
    const primeira = lookup.get(alvo.id);
    expect(lookup.get(alvo.id)).toBe(primeira);
  });

  it("ofício apagado ou desconhecido não tem duplicatas", () => {
    const lookup = createDuplicateLookup(dados);
    const apagado = dados.find((o) => o.deleted_at)!;
    expect(lookup.get(apagado.id)).toBeUndefined();
    expect(lookup.get("nao-existe")).toBeUndefined();
  });
});
