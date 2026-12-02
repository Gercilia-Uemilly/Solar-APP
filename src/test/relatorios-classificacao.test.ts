import { describe, expect, it } from "vitest";
import { classificarTipoDemanda, TIPO_DEMANDA_OUTROS } from "@/lib/tiposDemanda";
import { resolverBairro, rankearBairros, BAIRRO_NAO_IDENTIFICADO } from "@/lib/bairros";

describe("classificarTipoDemanda — evita falsos positivos de Saúde", () => {
  it("não classifica ofício genérico com Uberlândia/MG como Saúde", () => {
    expect(
      classificarTipoDemanda(
        "Solicitação diversa",
        "Uberlândia/MG",
        "Venho por meio deste solicitar providências no município de Uberlândia - MG."
      )
    ).toBe(TIPO_DEMANDA_OUTROS);
  });

  it("não dispara siglas curtas dentro de outras palavras (atuais, substituir, cobrança)", () => {
    expect(
      classificarTipoDemanda("Condições atuais", "", "Solicitamos substituir e evitar cobrança indevida em Uberlândia/MG.")
    ).toBe(TIPO_DEMANDA_OUTROS);
  });

  it("classifica corretamente demandas reais de Saúde e Pavimentação", () => {
    expect(classificarTipoDemanda("Falta de médico na UBS Santa Mônica")).toBe("Saúde");
    expect(classificarTipoDemanda("Atendimento na UAI Planalto")).toBe("Saúde");
    expect(classificarTipoDemanda("Recapeamento asfáltico na Av. Rondon Pacheco")).toBe("Tapa-buraco / Pavimentação");
  });
});

describe("resolverBairro — evita falsos positivos no texto livre do ofício", () => {
  it("não classifica 'centro de saúde', 'Minas Gerais' ou 'Parque do Sabiá' no texto livre como bairro", () => {
    expect(
      resolverBairro({
        bairro: "",
        assunto: "Manutenção no centro de saúde",
        conteudo: "Solicito manutenção no centro de saúde em Uberlândia, Minas Gerais, próximo ao Parque do Sabiá.",
      })
    ).toBe(BAIRRO_NAO_IDENTIFICADO);
  });

  it("respeita o campo bairro direto mesmo para nomes genéricos como Centro ou Brasil", () => {
    expect(resolverBairro({ bairro: "Centro" })).toBe("Centro");
    expect(resolverBairro({ bairro: "Bairro Brasil" })).toBe("Brasil");
  });

  it("identifica bairro real mencionado explicitamente no corpo ou local sem ser sequestrado por 'centro de saúde'", () => {
    expect(
      resolverBairro({
        bairro: "",
        local_demanda: "Centro de Saúde do bairro Tocantins",
      })
    ).toBe("Tocantins");

    expect(
      resolverBairro({
        bairro: "",
        assunto: "Tapa-buraco",
        conteudo: "Buraco na Rua 10, no bairro Santa Mônica, próximo ao Parque do Sabiá.",
      })
    ).toBe("Santa Mônica");
  });

  it("gera ranking sem inflar Centro com ofícios genéricos", () => {
    const ranking = rankearBairros([
      { bairro: "", assunto: "Limpeza no centro comunitário", conteudo: "Uberlândia, Minas Gerais." },
      { bairro: "Tibery", assunto: "Iluminação" },
    ]);
    expect(ranking.find((r) => r.name === "Centro")).toBeUndefined();
    expect(ranking.find((r) => r.name === "Tibery")?.value).toBe(1);
    expect(ranking.find((r) => r.name === BAIRRO_NAO_IDENTIFICADO)?.value).toBe(1);
  });
});