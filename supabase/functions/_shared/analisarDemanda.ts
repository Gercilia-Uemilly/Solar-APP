import { resolverChaveSecretaria } from "./oficioUtils.ts";
import { detectSecretaria } from "./detectSecretaria.ts";

export type DecisaoDemanda = "apto" | "rascunho" | "bloqueado";

export interface EntradaAnaliseDemanda {
  descricao?: string;
  assunto?: string;
  bairro?: string;
  local?: string;
  solicitante?: string;
  secretaria?: string;
  destinatario?: string;
}

export interface DocumentoPlanejado {
  orgao: string;
  assunto: string;
  providencia: string;
  justificativa: string;
}

export interface AnaliseDemanda {
  decisao: DecisaoDemanda;
  problema: string;
  providencia: string;
  servico_publico: string;
  orgao: string;
  justificativa: string;
  pendencias: string[];
  documentos: DocumentoPlanejado[];
}

export const semAcento = (texto: string) => (texto || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase();

export const MATRIZ_COMPETENCIAS = [
  {
    orgao: "Serviços Urbanos",
    padrao: /terreno\s+baldio|matagal|capina|rocagem|limpeza\s+(?:de|do|da|urbana)|calcada|passeio\s+publico/,
    justificativa: "Limpeza, capina e passeios públicos são competência de Serviços Urbanos na matriz aprovada.",
  },
  {
    orgao: "Infraestrutura",
    padrao: /tapa[\s-]?buracos?|\bburacos?\b|nivelamento|manutencao\s+(?:de|das|da)\s+(?:vias?|ruas?)|leito\s+carrocavel|reparos?\s+na\s+pista|recape|asfaltic|pavimentac/,
    justificativa: "A providência atinge a via, a pista ou o leito carroçável, competência de Infraestrutura.",
  },
  {
    orgao: "DMAE",
    padrao: /\bdmae\b|vazamento\s+(?:de\s+agua|na\s+rede)|falta\s+de\s+agua|rede\s+de\s+esgoto|agua\s+e\s+esgoto/,
    justificativa: "A solicitação envolve água ou esgoto, serviço atribuído ao DMAE.",
  },
  {
    orgao: "Polícia Militar (PMMG)",
    padrao: /\bpmmg\b|policia\s+militar|batalhao\s+da\s+policia/,
    justificativa: "O pedido é dirigido à Polícia Militar e não deve ser convertido em demanda de secretaria municipal.",
  },
] as const;

function textoDaEntrada(entrada: EntradaAnaliseDemanda): string {
  return semAcento([entrada.descricao, entrada.assunto, entrada.bairro, entrada.local].filter(Boolean).join(" "));
}

function pedidoSeguranca(texto: string): boolean {
  return /reforco\s+de\s+seguranca|medidas?\s+de\s+seguranca|seguranca\s+integrada|seguranca\s+publica|policiamento|rondas?\s+policiais?|inseguranca|assaltos?|furtos?|trafico\s+de\s+drogas|vandalismo/.test(texto)
    || (/\bseguranca\b/.test(texto) && /terreno\s+baldio|matagal|capina|limpeza/.test(texto));
}

export function planejarDocumentos(textoOriginal: string): DocumentoPlanejado[] {
  const texto = semAcento(textoOriginal);
  const documentos: DocumentoPlanejado[] = [];
  const limpeza = /terreno\s+baldio|matagal|capina|rocagem|limpeza\s+(?:de|do|da|urbana)/.test(texto);
  const pm = /\bpmmg\b|policia\s+militar|batalhao\s+da\s+policia/.test(texto);

  if (pm) {
    documentos.push({
      orgao: "Polícia Militar (PMMG)",
      assunto: "Adoção de medidas de segurança pela Polícia Militar",
      providencia: "Avaliar e adotar as medidas de segurança de competência da Polícia Militar.",
      justificativa: "Há solicitação expressa à Polícia Militar.",
    });
  } else if (pedidoSeguranca(texto)) {
    documentos.push({
      orgao: "Segurança Integrada",
      assunto: "Adoção de medidas de segurança",
      providencia: "Avaliar e adotar medidas de segurança no local relatado.",
      justificativa: "Há uma providência de segurança distinta dos serviços urbanos.",
    });
  }

  if (limpeza) {
    documentos.push({
      orgao: "Serviços Urbanos",
      assunto: "Capina e limpeza de terreno",
      providencia: "Realizar capina e limpeza do terreno relatado.",
      justificativa: "A limpeza do terreno exige documento próprio para Serviços Urbanos.",
    });
  }

  return documentos.filter((item, indice) => documentos.findIndex(outro => outro.orgao === item.orgao) === indice);
}

function buracoSemEstruturaDefinida(texto: string): boolean {
  if (!/\bburacos?\b|cavidade/.test(texto)) return false;
  if (!/corrego|proxim[ao]\s+ao\s+curso\s+de\s+agua/.test(texto)) return false;
  return !/buraco\s+(?:na|no)\s+(?:rua|pista|leito|calcada|terreno)|(?:na|no)\s+(?:rua|pista|leito\s+carrocavel|calcada|terreno)[^.!?]{0,50}\bburaco/.test(texto);
}

function consultaSemPaciente(texto: string): boolean {
  const consultaEspecializada = /consulta/.test(texto) && /reumatolog|cardiolog|ortoped|neurolog|oftalmolog|dermatolog|endocrinolog|psiquiatr/.test(texto);
  if (!consultaEspecializada) return false;
  const identificado = /(?:nome\s+do\s+paciente|paciente)\s*[:\-]\s*[a-zà-ú]{2,}(?:\s+(?!realiza|aguarda|está|esta|relata|possui|faz|usa|não|nao)[a-zà-ú]{2,}){1,4}/.test(texto)
    || /(?:para|atendimento\s+de)\s+(?:o\(a\)\s+)?(?:paciente\s+)?[a-zà-ú]{2,}\s+[a-zà-ú]{2,}(?:\s+[a-zà-ú]{2,})?/.test(texto);
  return !identificado;
}

export function analisarDemandaLocal(entrada: EntradaAnaliseDemanda): AnaliseDemanda {
  const texto = textoDaEntrada(entrada);
  const secretariaInformada = (entrada.secretaria || "").trim();
  const secretariaValida = secretariaInformada && !["solicitacao", "reclamacao", "requerimento"].includes(semAcento(secretariaInformada))
    ? resolverChaveSecretaria(secretariaInformada) || secretariaInformada
    : "";
  const orgaoDoDestinatario = resolverChaveSecretaria(entrada.destinatario || "");
  const orgaoValidado = secretariaValida || orgaoDoDestinatario;
  const documentosDetectados = planejarDocumentos([entrada.descricao, entrada.assunto].filter(Boolean).join(" "));
  const regra = MATRIZ_COMPETENCIAS.find(item => item.padrao.test(texto));
  const orgao = orgaoValidado || regra?.orgao || detectSecretaria(texto) || "";
  const pendencias: string[] = [];

  if (buracoSemEstruturaDefinida(texto)) {
    pendencias.push("Informe se o buraco está na rua, na calçada ou em um terreno e confirme o endereço ou um ponto de referência preciso.");
  }
  if (consultaSemPaciente(texto)) {
    pendencias.push("Identifique o paciente pelo nome e mantenha a especialidade médica solicitada; inclua um contato quando necessário.");
  }

  const documentos = documentosDetectados.length > 1 ? documentosDetectados : [];
  if (documentos.length > 1) {
    pendencias.push("A solicitação reúne competências diferentes. Prepare um ofício para cada órgão, sem misturar as providências.");
  }
  if (!orgao && documentos.length === 0) {
    pendencias.push("Não foi possível confirmar o órgão competente. Selecione o órgão ou revise a classificação antes de gerar.");
  }

  return {
    decisao: pendencias.length > 0 ? "bloqueado" : "apto",
    problema: (entrada.descricao || entrada.assunto || "").trim(),
    providencia: regra?.orgao === "DMAE" ? "Vistoria e reparo na rede de água ou esgoto." : "Providência correspondente ao relato.",
    servico_publico: regra?.orgao || orgao,
    orgao: documentos.length > 1 ? "" : orgao,
    justificativa: orgaoValidado ? "Órgão informado e validado pelo operador ou pelo Jr." : regra?.justificativa || "Classificação preliminar pelo conteúdo da demanda.",
    pendencias,
    documentos,
  };
}

export function criarPromptAnaliseSemantica(entrada: EntradaAnaliseDemanda, local: AnaliseDemanda): string {
  return `Classifique semanticamente a solicitação antes da redação. Compreenda problema, providência, serviço público, estrutura afetada e competência. Não decida por palavra isolada e não invente competências.
MATRIZ APROVADA: terreno baldio/matagal/limpeza/calçada pública = Serviços Urbanos; nivelamento/manutenção de via/pista/leito carroçável = Infraestrutura; água/esgoto = DMAE; segurança municipal = Segurança Integrada; pedido à PMMG = Polícia Militar (PMMG).
ÓRGÃOS VÁLIDOS: Serviços Urbanos, Infraestrutura, Segurança Integrada, DMAE, Polícia Militar (PMMG), Saúde, Educação, Trânsito e Transportes (SETTRAN), Gestão Ambiental e Sustentabilidade, Desenvolvimento Social, Habitação, Cultura e Turismo.
Se houver mais de uma competência, retorne um item por documento. Se faltar dado essencial, marque bloqueado e explique em pendencias. Não escolha Serviços Urbanos como padrão.
RETORNE SOMENTE JSON: {"problema":"...","providencia":"...","servico_publico":"...","orgao":"","justificativa":"...","decisao":"apto|rascunho|bloqueado","pendencias":[],"documentos":[{"orgao":"","assunto":"","providencia":"","justificativa":""}]}
ENTRADA: ${JSON.stringify(entrada)}
ANÁLISE LOCAL AUXILIAR (não é prova de competência): ${JSON.stringify(local)}`;
}

export function validarAnaliseSemantica(valor: any, local: AnaliseDemanda, entrada: EntradaAnaliseDemanda): AnaliseDemanda {
  const explicita = local.justificativa.startsWith("Órgão informado") ? local.orgao : "";
  const orgaoIA = resolverChaveSecretaria(String(valor?.orgao || ""));
  const orgao = explicita || orgaoIA || local.orgao;
  const documentosIA = Array.isArray(valor?.documentos) ? valor.documentos.map((item: any) => ({
    orgao: resolverChaveSecretaria(String(item?.orgao || "")),
    assunto: String(item?.assunto || "Solicitação específica"),
    providencia: String(item?.providencia || "Providência de competência do órgão."),
    justificativa: String(item?.justificativa || "Competência identificada na análise semântica."),
  })).filter((item: DocumentoPlanejado) => item.orgao) : [];
  const documentos = documentosIA.length > 1 ? documentosIA : local.documentos;
  const pendencias = [...new Set([...local.pendencias.filter(p => !p.startsWith("Não foi possível confirmar")), ...(Array.isArray(valor?.pendencias) ? valor.pendencias.map(String) : [])])];
  if (documentos.length > 1 && !pendencias.some(p => p.includes("competências diferentes"))) {
    pendencias.push("A solicitação reúne competências diferentes. Prepare um ofício para cada órgão, sem misturar as providências.");
  }
  if (!orgao && documentos.length === 0) pendencias.push("Não foi possível confirmar o órgão competente. Selecione o órgão ou revise a classificação antes de gerar.");

  return {
    decisao: pendencias.length > 0 || valor?.decisao === "bloqueado" ? "bloqueado" : valor?.decisao === "rascunho" ? "rascunho" : "apto",
    problema: String(valor?.problema || local.problema),
    providencia: String(valor?.providencia || local.providencia),
    servico_publico: String(valor?.servico_publico || local.servico_publico),
    orgao: documentos.length > 1 ? "" : orgao,
    justificativa: String(valor?.justificativa || local.justificativa),
    pendencias: [...new Set(pendencias)],
    documentos,
  };
}

export function removerRegistroTecnicoInterno(html: string): string {
  const dataHora = String.raw`(?:<(?:strong|b)>)?\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?(?:\s*,?\s*(?:às|as)\s+\d{1,2}[:h]\d{2})?(?:<\/(?:strong|b)>)?`;
  const reInline = new RegExp(
    `,?\\s*(?:em\\s+)?(?:registro|atendimento|protocolo)\\s+(?:realizado|datado|formalizado|efetuado|aberto|recebido)(?:\\s+(?:em|de|no\\s+dia))?\\s+${dataHora}\\s*,?`,
    "gi",
  );
  const reFraseComEnvio = new RegExp(
    `(?:O\\s+registro|A\\s+demanda|O\\s+atendimento)\\s+foi\\s+(?:formalizad[oa]|registrad[oa]|realizad[oa]|efetuad[oa]|recebid[oa])\\s+(?:em|no\\s+dia)\\s+${dataHora}\\s*,?\\s*com\\s+envio\\s+de\\s+`,
    "gi",
  );
  const reFraseIsolada = new RegExp(
    `(?:O\\s+registro|A\\s+demanda|O\\s+atendimento)\\s+foi\\s+(?:formalizad[oa]|registrad[oa]|realizad[oa]|efetuad[oa]|recebid[oa])\\s+(?:em|no\\s+dia)\\s+${dataHora}\\s*\\.?\\s*`,
    "gi",
  );
  const reRegistradoEm = new RegExp(
    `,?\\s*(?:registrad[oa]|formalizad[oa]|protocolad[oa]|recebid[oa])\\s+(?:em|no\\s+dia)\\s+${dataHora}\\s*,?`,
    "gi",
  );

  // "..., conforme registro realizado em 11/11/2026, às 16:41." — remove a frase inteira, sem deixar "conforme" sobrando.
  const reConforme = new RegExp(
    `,?\\s*(?:conforme|segundo|de\\s+acordo\\s+com)\\s+(?:o\\s+)?(?:registro|atendimento|protocolo)\\s+(?:realizado|datado|formalizado|efetuado|aberto|recebido)(?:\\s+(?:em|de|no\\s+dia))?\\s+${dataHora}\\s*`,
    "gi",
  );
  // Referência genérica à casa do solicitante no lugar do endereço.
  const reCasaDaPessoa =
    /(?:em\s+frente\s+(?:à|a|d[aeo])|na\s+frente\s+d[aeo])\s+(?:minha\s+|sua\s+)?(?:casa|resid[eê]ncia)\s+d[aeo]s?\s+(?:pessoa|solicitante|munícipe|municipe|cidadã?o|moradora?|requerente)/gi;

  return (html || "")
    .replace(reConforme, "")
    .replace(reCasaDaPessoa, "no local indicado")
    .replace(reFraseComEnvio, "Foram enviados registros com ")
    .replace(reFraseIsolada, "")
    .replace(reInline, " ")
    .replace(reRegistradoEm, " ")
    .replace(/<p([^>]*)>\s*(?:a\s+demanda\s+foi\s+registrada|registro\s+técnico\s+interno)[^<]*\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?[^<]*<\/p>/gi, "")
    .replace(/<p[^>]*>\s*<\/p>/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;])/g, "$1")
    .replace(/,\s*,+/g, ",")
    .trim();
}

export function garantirAssuntoSugerido(
  assuntoSugerido: string | undefined,
  assuntoInformado: string | undefined,
  entrada: { descricao?: string; local?: string; bairro?: string; orgao?: string },
): string {
  const limpar = (valor?: string) =>
    (valor || "")
      .replace(/^(?:assunto\s*:\s*)+/i, "")
      .replace(/\s*[-–—]?\s*bairro\s+n[ãa]o\s+informado/gi, "")
      .replace(/\s+/g, " ")
      .trim();

  const daIA = limpar(assuntoSugerido);
  if (daIA.length >= 4) return daIA.slice(0, 120);

  const informado = limpar(assuntoInformado);
  if (informado.length >= 4) return informado.slice(0, 120);

  const baseDescricao = limpar(entrada.descricao)
    .split(/[.!?\n]/)[0]
    ?.trim()
    .slice(0, 75) || "";
  const partes = [baseDescricao || (entrada.orgao ? `Solicitação — ${entrada.orgao}` : "Solicitação de providências")];
  const bairroLimpo = limpar(entrada.bairro);
  if (bairroLimpo && !partes[0].toLowerCase().includes(bairroLimpo.toLowerCase())) {
    partes.push(bairroLimpo);
  }
  return partes.join(" - ").slice(0, 120);
}
