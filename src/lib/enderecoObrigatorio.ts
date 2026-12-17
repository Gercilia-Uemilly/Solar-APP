/**
 * Ofícios de obra/serviço no local (limpeza de lote, buraco, poda, iluminação...)
 * não podem ser gerados nem salvos sem endereço ou ponto de referência:
 * sem ele a IA escrevia frases vagas como "em frente à casa da pessoa" (ofício 2298).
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

export function exigeEndereco(
  secretaria: string | null | undefined,
  ...textos: Array<string | null | undefined>
): boolean {
  const sec = norm(secretaria || "");
  if (SECRETARIAS_NO_LOCAL.some((s) => sec.includes(s))) return true;
  return PALAVRAS_NO_LOCAL.test(norm(textos.filter(Boolean).join(" ")));
}

export function faltaEndereco(
  secretaria: string | null | undefined,
  endereco: string | null | undefined,
  local: string | null | undefined,
  ...textos: Array<string | null | undefined>
): boolean {
  if (!exigeEndereco(secretaria, ...textos)) return false;
  return !((endereco || "").trim().length >= 4 || (local || "").trim().length >= 4);
}

export const AVISO_ENDERECO = {
  title: "Informe o endereço",
  description: "Este tipo de ofício precisa do endereço (rua e número) ou de um ponto de referência na aba Dados antes de continuar.",
};
