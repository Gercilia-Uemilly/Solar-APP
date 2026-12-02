/**
 * Normalização e identificação de bairros de Uberlândia.
 *
 * Muitos ofícios chegam com o campo `bairro` preenchido com endereço
 * ("Rua Rio Grande do Norte, nº 105") ou vazio. Este módulo tenta descobrir
 * o bairro real cruzando `bairro`, `endereco_completo`, `local_demanda`,
 * `assunto` e `conteudo` contra o dicionário oficial de bairros.
 */

export const BAIRROS_UBERLANDIA: string[] = [
  "Alto Umuarama", "Alvorada", "Aclimação", "Alto Independência", "Aparecida",
  "Bom Jesus", "Bosque dos Buritis", "Brasil", "Buritis", "Canaã",
  "Carajás", "Cazeca", "Centro", "Chácaras Tubalina", "Cidade Jardim",
  "Copacabana", "Custódio Pereira", "Daniel Fonseca", "Distrito Industrial",
  "Dom Almir", "Dona Zulmira", "Fundinho", "Gávea", "Granada", "Granja Marileusa",
  "Gran Ville", "Grand Ville", "Guarani", "Jaraguá", "Jardim Botânico",
  "Jardim Brasília", "Jardim Canaã", "Jardim Holanda", "Jardim Inconfidência",
  "Jardim Ipanema", "Jardim das Palmeiras", "Jardim Patrícia", "Jardim Sul",
  "Joana Darc", "Kennedy", "Laranjeiras", "Liberdade", "Lídice", "Loanda",
  "Luizote de Freitas", "Maravilha", "Mansões Aeroporto", "Mansour",
  "Marta Helena", "Martins", "Minas Gerais", "Mirante", "Monte Hebron",
  "Morada da Colina", "Morada do Sol", "Morada Nova", "Morumbi", "Nossa Senhora Aparecida",
  "Nova Uberlândia", "Novo Mundo", "Osvaldo Rezende", "Panorama", "Pacaembu",
  "Panorama Parque", "Patrimônio", "Pampulha", "Pequis", "Planalto",
  "Portal do Vale", "Presidente Roosevelt", "Prosperidade", "Res. Integração",
  "Residencial Integração", "Roosevelt", "Saraiva", "Santa Luzia", "Santa Mônica",
  "Santa Rosa", "Santa Maria", "São Jorge", "São Gabriel", "São Vicente de Paulo",
  "Segismundo Pereira", "Seringueiras", "Shopping Park", "Segismundo",
  "Taiaman", "Tabajaras", "Tibery", "Tocantins", "Tubalina", "Umuarama",
  "Vigilato Pereira", "Vila Marielza", "Zona Leste", "Glória", "Nova Gávea",
  "Alto Novo Mundo", "Chácaras Panorama", "Cidade Verde", "Élisson Prieto",
  "Integração", "Jardim Europa", "Jardim América", "Nossa Senhora das Graças",
  "Novo Umuarama", "Parque do Sabiá", "Sucupira", "Tapuirama", "Cruzeiro dos Peixotos",
  "Martinésia", "Miraporanga",
];

/** Grafias erradas / variações → bairro canônico */
const ALIASES: Record<string, string> = {
  "masour": "Mansour",
  "mansour iii": "Mansour",
  "mansour ii": "Mansour",
  "canaa": "Canaã",
  "cana": "Canaã",
  "luizote": "Luizote de Freitas",
  "luizote iii": "Luizote de Freitas",
  "luizote iv": "Luizote de Freitas",
  "parque municipal luizote de freitas": "Luizote de Freitas",
  "taiamam": "Taiaman",
  "industrial - taiaman": "Taiaman",
  "osvaldo resende": "Osvaldo Rezende",
  "shopping park": "Shopping Park",
  "zona leste": "Zona Leste",
  "roosevelt": "Presidente Roosevelt",
  "res. integracao": "Residencial Integração",
  "res integracao": "Residencial Integração",
  "integracao": "Residencial Integração",
  "gran ville": "Granville",
  "grand ville": "Granville",
  "granville": "Granville",
  "sao jorge": "São Jorge",
  "gloria": "Glória",
  "jardim gloria": "Glória",
  "terminal novo mundo": "Novo Mundo",
  "terminal santa luzia": "Santa Luzia",
  "alto umuarama": "Alto Umuarama",
};

export const BAIRRO_NAO_IDENTIFICADO = "Não identificado";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Frases comuns em ofícios que contêm nomes de bairros mas NÃO indicam o bairro da demanda */
const FRASES_NAO_BAIRRO: RegExp[] = [
  /\bcentro\s+(?:de\s+(?:saude|zoonoses|referencia|atendimento|especialidades|convivencia|educacao|reabilitacao|treinamento|triagem|controle|operacoes|abastecimento|apoio)|comunitario|esportivo|educacional|municipal|administrativo|social|cultural|cirurgico|medico|pop|dia|integrado|tecnico|de\s+esportes)\b/g,
  /\b(?:estado\s+de|governo\s+de|uberlandia[\s,\-\/]+|mg[\s,\-\/]+)minas\s+gerais\b/g,
  /\bbanco\s+do\s+brasil\b/g,
  /\bpatrimonio\s+(?:publico|historico|cultural|municipal)\b/g,
  /\bliberdade\s+(?:de\s+expressao|sindical|religiosa|provisoria)\b/g,
];

/** Nomes ambíguos que só devem casar em texto livre quando acompanhados de indicador explícito de bairro */
const NOMES_AMBIGUOS = new Set([
  "centro", "brasil", "aparecida", "planalto", "integracao", "liberdade",
  "prosperidade", "maravilha", "mirante", "patrimonio", "panorama",
  "gloria", "alvorada", "minas gerais", "parque do sabia", "zona leste",
  "bom jesus", "cidade verde", "granada", "kennedy", "martins", "guarani",
]);

function limparFalsosPositivos(textoNorm: string): string {
  let limpo = textoNorm;
  for (const re of FRASES_NAO_BAIRRO) {
    limpo = limpo.replace(re, " ");
  }
  return limpo.replace(/\s+/g, " ").trim();
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buscarBairroEmCampo(
  valor: string | null | undefined,
  opts: { exigirIndicadorExplicito?: boolean; bloquearAmbiguosSemIndicador?: boolean } = {}
): string | null {
  if (!valor || !valor.trim()) return null;
  const alvo = limparFalsosPositivos(norm(valor));
  if (!alvo) return null;

  // 1. Primeiro procura menções explícitas ("bairro X", "setor X", "residencial X", "distrito de X")
  for (const { key, canonical } of INDEX) {
    if (key.length < 4) continue;
    const k = escapeRe(key);
    const reExplicito = new RegExp(`(?:^|[^a-z0-9])(?:bairro|setor|residencial|res\\.?|distrito\\s+de)\\s+${k}(?:[^a-z0-9]|$)`);
    if (reExplicito.test(alvo)) return canonical;
  }

  if (opts.exigirIndicadorExplicito) {
    // Também aceita formato de endereço explícito no corpo: "– <Bairro> – Uberlândia" ou ", <Bairro>, Uberlândia"
    for (const { key, canonical } of INDEX) {
      if (key.length < 4 || NOMES_AMBIGUOS.has(key)) continue;
      const k = escapeRe(key);
      const reEnd = new RegExp(`(?:,|–|-|/)\\s*${k}\\s*(?:,|–|-|/)\\s*uberlandia\\b`);
      if (reEnd.test(alvo)) return canonical;
    }
    return null;
  }

  // 2. Busca geral no campo estruturado (endereço / local / assunto)
  for (const { key, canonical } of INDEX) {
    if (key.length < 4) continue;
    if (opts.bloquearAmbiguosSemIndicador && NOMES_AMBIGUOS.has(key)) continue;
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRe(key)}(?:[^a-z0-9]|$)`);
    if (re.test(alvo)) return canonical;
  }
  return null;
}

/** Índice: forma normalizada → nome canônico (ordenado do mais longo para o mais curto) */
const INDEX: { key: string; canonical: string }[] = (() => {
  const map = new Map<string, string>();
  for (const b of BAIRROS_UBERLANDIA) map.set(norm(b), b);
  for (const [alias, canonical] of Object.entries(ALIASES)) map.set(norm(alias), canonical);
  return Array.from(map.entries())
    .map(([key, canonical]) => ({ key, canonical }))
    .sort((a, b) => b.key.length - a.key.length);
})();

const PREFIXO_LOGRADOURO =
  /^(rua|r\.|av|av\.|avenida|praca|praça|alameda|al\.|travessa|rodovia|rod\.|br[- ]?\d|mgc|anel|viaduto|trevo|via|estrada|passarela|rotatoria|rotatória|terminal|condominio|condomínio)\b/i;

/** Um valor de bairro que na verdade é um endereço/logradouro? */
export function pareceLogradouro(valor: string): boolean {
  const v = valor.trim();
  if (!v) return false;
  if (PREFIXO_LOGRADOURO.test(v)) return true;
  // "Fulano de Tal, 123" ou termina com número de casa
  if (/,\s*n?º?\s*\d+/i.test(v) || /\s\d{2,5}$/.test(v)) return true;
  return false;
}

export interface OficioBairroFonte {
  bairro?: string | null;
  endereco_completo?: string | null;
  local_demanda?: string | null;
  assunto?: string | null;
  conteudo?: string | null;
}

/**
 * Descobre o bairro real de um ofício.
 * Ordem de prioridade:
 * 1) campo `bairro` (correspondência exata ou dicionário dentro do próprio campo)
 * 2) campos estruturados de localização (`endereco_completo`, `local_demanda`)
 * 3) `assunto` (sem nomes genéricos soltos)
 * 4) `conteudo` (somente com menção explícita de bairro/setor/residencial/endereço)
 */
export function resolverBairro(o: OficioBairroFonte): string {
  const bruto = (o.bairro || "").trim();

  if (bruto && !pareceLogradouro(bruto)) {
    const direto = INDEX.find((i) => i.key === norm(bruto.replace(/^bairro\s+/i, "")));
    if (direto) return direto.canonical;
  }

  // 1) Dicionário dentro do próprio campo `bairro` (ex.: "Rua X - Santa Mônica")
  const noBairro = buscarBairroEmCampo(bruto);
  if (noBairro) return noBairro;

  // 2) Campos estruturados de endereço/local
  const noEndereco = buscarBairroEmCampo(o.endereco_completo);
  if (noEndereco) return noEndereco;
  const noLocal = buscarBairroEmCampo(o.local_demanda, { bloquearAmbiguosSemIndicador: true });
  if (noLocal) return noLocal;

  // 3) Assunto (bloqueia nomes genéricos sem indicador explícito "bairro X")
  const noAssunto = buscarBairroEmCampo(o.assunto, { bloquearAmbiguosSemIndicador: true });
  if (noAssunto) return noAssunto;

  // 4) Corpo do texto: somente com indicador explícito ("bairro X", "residencial X", etc.)
  const noConteudo = buscarBairroEmCampo(o.conteudo, { exigirIndicadorExplicito: true });
  if (noConteudo) return noConteudo;

  // Nome curto não reconhecido, mas que não é logradouro: aceita como bairro informado
  if (bruto && !pareceLogradouro(bruto) && bruto.length <= 35 && !/^(teste|x|\d+)$/i.test(bruto)) {
    return bruto.replace(/^bairro\s+/i, "").trim();
  }

  return BAIRRO_NAO_IDENTIFICADO;
}

/** Ranking de bairros a partir de uma lista de ofícios */
export function rankearBairros<T extends OficioBairroFonte>(
  oficios: T[]
): { name: string; value: number }[] {
  const map = new Map<string, number>();
  for (const o of oficios) {
    const b = resolverBairro(o);
    map.set(b, (map.get(b) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}
