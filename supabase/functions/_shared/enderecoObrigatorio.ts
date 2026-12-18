/**
 * Ofícios de obra/serviço no local (limpeza de lote, buraco, poda, iluminação...)
 * não podem ser gerados nem salvos sem endereço ou ponto de referência:
 * sem ele a IA escrevia frases vagas como "em frente à casa da pessoa" (ofício 2298).
 *
 * Fonte única da regra: usada pela tela do Solar (via src/lib/enderecoObrigatorio.ts)
 * e pela geração automática dos ofícios que chegam pelo WhatsApp.
 */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const SECRETARIAS_NO_LOCAL = [
  "servicos urbanos",
  "infraestrutura",
  "obras",
  "transito",
  "gestao ambiental",
  "meio ambiente",
  "planejamento urbano",
  "dmae",
  "agua e esgoto",
];

const PALAVRAS_NO_LOCAL =
  /\b(lote|terreno|buraco|tapa[- ]?buraco|asfalto|pavimenta\w*|cal[cç]ada|rua|avenida|bueiro|esgoto|entulho|ca[cç]amba|mato|ro[cç]agem|capina|poda|[aá]rvore|ilumina[cç][aã]o|l[aâ]mpada|poste|sinaliza\w*|redutor|lombada|ponto de [oô]nibus|pra[cç]a|infesta[cç][aã]o|rato|dengue|abandonad[oa])\b/;

/** Referências que não dizem onde é ("casa da pessoa", "no local indicado"). */
const LOCAL_VAGO =
  /^(?:.*\b(?:casa|resid[eê]ncia)\s+d[oa]s?\s+(?:pessoa|solicitante|mun[ií]cipe|morador|moradora|cidad[aã]o?|requerente)\b.*|\s*(?:no\s+)?local\s+indicado\.?\s*|\s*n[aã]o\s+informad[oa]\.?\s*|\s*-+\s*)$/;

function localValido(valor: string | null | undefined): boolean {
  const v = (valor || "").trim();
  if (v.length < 4) return false;
  return !LOCAL_VAGO.test(norm(v));
}

export function exigeEndereco(
  secretaria: string | null | undefined,
  ...textos: Array<string | null | undefined>
): boolean {
  const sec = norm(secretaria || "");
  if (SECRETARIAS_NO_LOCAL.some((s) => sec.includes(s))) return true;
  // "situação de rua" é pedido social, não serviço no local.
  const texto = norm(textos.filter(Boolean).join(" ")).replace(
    /\b(situacao|populacao|moradore?s?|pessoas?)\s+(em\s+situacao\s+)?de\s+rua\b/g,
    " ",
  );
  return PALAVRAS_NO_LOCAL.test(texto);
}

export function faltaEndereco(
  secretaria: string | null | undefined,
  endereco: string | null | undefined,
  local: string | null | undefined,
  ...textos: Array<string | null | undefined>
): boolean {
  if (!exigeEndereco(secretaria, ...textos)) return false;
  return !(localValido(endereco) || localValido(local));
}

/**
 * Ofícios do WhatsApp não têm formulário: o endereço muitas vezes vem só no
 * texto da pessoa ("Rua das Flores, 120", "em frente à Escola Y").
 */
const LOGRADOURO = "(?:rua|r\\.|avenida|av\\.?|alameda|al\\.|travessa|tv\\.|rodovia|estrada|pra[cç]a)";
const NOME_LOGRADOURO = "[\\p{L}\\d .'-]{2,60}?";
// "Rua Tal, 120", "Rua Tal nº 120", "Rua Tal número 120" (mas não "na rua desde 2025")
const ENDERECO_NUMERO_MARCADO = new RegExp(
  `(?:^|[^\\p{L}])${LOGRADOURO}\\s+${NOME_LOGRADOURO}(?:,\\s*|\\s+)(?:n[º°o.]\\s*|n[uú]mero\\s+)?(?<!(?:desde|h[aá]|faz|em|ano|anos|de|at[eé]|uns|umas|mais|quase|dia|dias)\\s)\\d{1,5}(?=\\s*(?:[,.;)]|-|$)|\\s+(?:bairro|apto|apartamento|casa|bloco|qd|quadra|lote|no|na|em)\\b)`,
  "iu",
);
const NUMERO_CASA = /(?:^|\s)n[º°]\s*\d{1,5}\b/i;
const CEP = /\bcep:?\s*\d{5}-?\d{3}\b/i;
const PONTO_REFERENCIA =
  /(?:^|[^\p{L}])(?:em frente|pr[oó]ximo|perto|ao lado|esquina|atr[aá]s|defronte)\s+(?:a|ao|à|aos|às|da|do|das|dos|de|com)\s+(?!(?:casa|resid[eê]ncia|onde|aqui|l[aá]|ela|ele|minha|meu|sua|seu|lote|terreno|local)(?:[^\p{L}]|$))\p{L}{3,}/iu;

export function enderecoNoTexto(texto: string | null | undefined): boolean {
  const t = (texto || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  if (!t.trim()) return false;
  // O nome da rua tem que começar com maiúscula: "buraco na rua da minha casa"
  // não conta como endereço, "Rua Tal" conta.
  const re = new RegExp(`(?:^|[^\\p{L}])${LOGRADOURO}\\s+(?:d[aoe]s?\\s+)?(\\p{L})`, "giu");
  let temNomeProprio = false;
  for (const m of t.matchAll(re)) {
    const letra = m[1];
    if (letra === letra.toUpperCase() && letra !== letra.toLowerCase()) temNomeProprio = true;
  }
  return (
    temNomeProprio ||
    ENDERECO_NUMERO_MARCADO.test(t) ||
    NUMERO_CASA.test(t) ||
    CEP.test(t) ||
    PONTO_REFERENCIA.test(t)
  );
}

export interface OficioWhatsAppEndereco {
  secretaria_identificada?: string | null;
  endereco_completo?: string | null;
  local_demanda?: string | null;
  assunto?: string | null;
  tipo_demanda?: string | null;
  conteudo?: string | null;
}

/** Palavras que vêm depois de "rua"/"avenida" e não são nome de rua ("rua da minha casa"). */
const NAO_E_NOME_DE_RUA = new Set([
  "minha", "meu", "minhas", "meus", "sua", "seu", "nossa", "nosso", "dela", "dele", "deles", "delas",
  "casa", "frente", "cima", "baixo", "tras", "lado", "perto", "onde", "aqui", "ali", "la", "esta", "essa",
  "aquela", "principal", "debaixo", "inteira", "toda", "todo", "mesma", "mesmo", "nao", "sem", "que",
  "pessoa", "solicitante", "moradora", "morador", "escola", "igreja", "praca", "informado", "informada",
  "desde", "ha", "faz", "com", "para", "pra", "por", "e", "tem", "ta", "esta", "fica",
]);

/**
 * Endereço de verdade para ofício do WhatsApp: nome da rua/avenida (ex.: "Rua das Acácias")
 * ou CEP. Ponto de referência sozinho ("na frente da casa da Emily", ofício 2592) não basta.
 */
export function temRuaDeVerdade(texto: string | null | undefined): boolean {
  const t = norm((texto || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  if (!t.trim()) return false;
  if (CEP.test(t)) return true;
  const re = /(?:^|[^a-z0-9])(?:rua|r\.|avenida|av\.?|alameda|al\.|travessa|tv\.|rodovia|estrada|praca|anel viario)\s+(?:d[aoe]s?\s+)?([a-z0-9]+)/g;
  for (const m of t.matchAll(re)) {
    const nome = m[1];
    if (/^\d+$/.test(nome) || (nome.length >= 3 && !NAO_E_NOME_DE_RUA.has(nome))) return true;
  }
  return false;
}

/**
 * true = não gerar: é serviço no local e não há nome de rua/avenida (ou CEP)
 * no endereço, no local ou no texto. Antes um local qualquer bastava e o 2592
 * saiu com "um terreno na frente da casa da Emily".
 */
export function faltaEnderecoOficioWhatsApp(o: OficioWhatsAppEndereco): boolean {
  const conteudo = (o.conteudo || "").replace(/<[^>]+>/g, " ");
  if (!exigeEndereco(o.secretaria_identificada, o.assunto, o.tipo_demanda, conteudo)) return false;
  return !(temRuaDeVerdade(o.endereco_completo) || temRuaDeVerdade(o.local_demanda) || temRuaDeVerdade(conteudo));
}

export function mensagemFaltaEndereco(
  assunto: string | null | undefined,
  codigoContato?: string | null,
): string {
  const a = (assunto || "").trim();
  const c = (codigoContato || "").trim();
  const linhaAssunto = a ? `Assunto: ${a}\n` : "";
  const linhaCodigo = c ? `Contato: ${c}\n` : "";
  return (
    "⚠️ *Ofício NÃO gerado: falta o endereço*\n" +
    linhaAssunto +
    linhaCodigo +
    "\nEsse pedido é de serviço no local e precisa da rua e número ou de um ponto de referência " +
    "(ex.: em frente à Escola X). Peça à pessoa e complete o endereço no rascunho do Solar. " +
    "Depois é só gerar o texto lá."
  );
}

export const AVISO_ENDERECO = {
  title: "Informe o endereço",
  description: "Este tipo de ofício precisa do endereço (rua e número) ou de um ponto de referência na aba Dados antes de continuar.",
};
