import { describe, expect, it } from "vitest";
import { analisarDemandaLocal, garantirAssuntoSugerido, planejarDocumentos, removerRegistroTecnicoInterno, validarAnaliseSemantica } from "../../supabase/functions/_shared/analisarDemanda";
import { getDestinatario, getVocativo } from "../../supabase/functions/_shared/oficioUtils";

describe("classificação com casos reais", () => {
  it("2227: terreno baldio com matagal vai para Serviços Urbanos, sem Saúde", () => {
    const analise = analisarDemandaLocal({ descricao: "Terreno baldio com matagal, risco de ratos e mosquitos", local: "Rua Gago Coutinho, 724 - Aclimação" });
    expect(analise.orgao).toBe("Serviços Urbanos");
    expect(analise.decisao).toBe("apto");
  });

  it("2245: calçada pública perto de escola não vira Educação nem dois ofícios", () => {
    const analise = analisarDemandaLocal({ descricao: "Construção de calçada em imóvel público próximo à creche e escola Eurico Silva" });
    expect(analise.orgao).toBe("Serviços Urbanos");
    expect(analise.documentos).toHaveLength(0);
  });

  it("2247: buraco próximo ao córrego exige estrutura e localização precisas", () => {
    const analise = analisarDemandaLocal({ descricao: "Buraco próximo ao córrego", local: "Rua Mercúrio - Maravilha" });
    expect(analise.decisao).toBe("bloqueado");
    expect(analise.pendencias.join(" ")).toContain("rua, na calçada ou em um terreno");
  });

  it("2249: nivelamento e manutenção de vias vão para Infraestrutura", () => {
    const analise = analisarDemandaLocal({ descricao: "Nivelamento e manutenção das vias no Assentamento Maná" });
    expect(analise.orgao).toBe("Infraestrutura");
  });

  it("2276: DMAE usa destinatário e vocativo oficiais", () => {
    const analise = analisarDemandaLocal({ descricao: "Vazamento de água na rede junto à residência" });
    expect(analise.orgao).toBe("DMAE");
    expect(getDestinatario(analise.orgao)).toBe("Sr(a). Diretor(a) Geral do Departamento Municipal de Água e Esgoto (DMAE)");
    expect(getVocativo(analise.orgao)).toBe("Excelentíssimo(a) Senhor(a) Diretor(a) Geral,");
  });

  it("2282: consulta sem nome do paciente fica bloqueada", () => {
    const analise = analisarDemandaLocal({ descricao: "A paciente aguarda consulta com reumatologista e acompanhamento", solicitante: "Valeriana" });
    expect(analise.decisao).toBe("bloqueado");
    expect(analise.pendencias.join(" ")).toContain("Identifique o paciente");
  });

  it("consulta com paciente identificado pode prosseguir", () => {
    const analise = analisarDemandaLocal({ descricao: "Solicito consulta com reumatologista. Paciente: Maria Silva, em tratamento contínuo." });
    expect(analise.pendencias).not.toContain(expect.stringContaining("Identifique o paciente"));
  });

  it("segurança e limpeza geram dois planos distintos", () => {
    const documentos = planejarDocumentos("Solicito medidas de segurança e capina e limpeza de terreno baldio");
    expect(documentos.map(item => item.orgao)).toEqual(["Segurança Integrada", "Serviços Urbanos"]);
  });

  it("pedido à PMMG nunca cai em Serviços Urbanos", () => {
    const analise = analisarDemandaLocal({ descricao: "Solicito policiamento da PMMG no bairro" });
    expect(analise.orgao).toBe("Polícia Militar (PMMG)");
    expect(analise.orgao).not.toBe("Serviços Urbanos");
  });

  it("seleção validada pelo operador não é substituída pela IA", () => {
    const local = analisarDemandaLocal({ descricao: "Manutenção de via", secretaria: "Serviços Urbanos" });
    const analise = validarAnaliseSemantica({ orgao: "Infraestrutura", decisao: "apto" }, local, {});
    expect(analise.orgao).toBe("Serviços Urbanos");
  });

  it("análise semântica pode exigir complementação", () => {
    const local = analisarDemandaLocal({ descricao: "Solicito providência no local" });
    const analise = validarAnaliseSemantica({ orgao: "", decisao: "bloqueado", pendencias: ["Confirme o endereço."] }, local, {});
    expect(analise.decisao).toBe("bloqueado");
    expect(analise.pendencias).toContain("Confirme o endereço.");
  });
});

describe("registro técnico interno", () => {
  it("remove data e hora de registro sem apagar a demanda", () => {
    const html = "<p>Conforme relatos, em registro datado de 04/11/2026, às 11:56, foi informada a existência de cavidade.</p>";
    const limpo = removerRegistroTecnicoInterno(html);
    expect(limpo).not.toContain("11:56");
    expect(limpo).not.toContain("registro datado");
    expect(limpo).toContain("cavidade");
  });

  it("preserva data relevante fornecida pelo cidadão", () => {
    const html = "<p>Em 07/11/2026, equipe esteve no local, mas o vazamento permanece.</p>";
    expect(removerRegistroTecnicoInterno(html)).toBe(html);
  });

  it("remove registro formalizado com data e hora em negrito (caso real 2397)", () => {
    const html = "<p>O registro foi formalizado em <strong>23/11/2026, às 12:40</strong>, com envio de <strong>fotos e vídeos</strong> demonstrando a situação.</p>";
    const limpo = removerRegistroTecnicoInterno(html);
    expect(limpo).not.toContain("23/11/2026");
    expect(limpo).not.toContain("12:40");
    expect(limpo).toContain("fotos e vídeos");
  });

  it("preserva horário real do problema relatado pelo cidadão (caso real 2426)", () => {
    const html = "<p>A <strong>Linha A144</strong>, no horário das <strong>6:20</strong>, no dia 25/11, não realizou a passagem prevista.</p>";
    expect(removerRegistroTecnicoInterno(html)).toBe(html);
  });
});

describe("assunto automático", () => {
  it("usa o assunto sugerido pela IA e remove prefixos ou marcadores inválidos", () => {
    expect(garantirAssuntoSugerido("Assunto: Capina na Rua X - Bairro não informado", "", {})).toBe("Capina na Rua X");
  });

  it("gera assunto fallback automático quando a IA devolve vazio", () => {
    const assunto = garantirAssuntoSugerido("", "", {
      descricao: "Limpeza de terreno baldio na Rua Paris",
      bairro: "Tibery",
      orgao: "Serviços Urbanos",
    });
    expect(assunto).toContain("Limpeza de terreno baldio na Rua Paris");
    expect(assunto).toContain("Tibery");
  });
});
