export const TERMO_AUTORIZACAO_URL = "/templates/termo_autorizacao_fabao.docx";

export const MENSAGEM_TERMO_SOLICITANTE =
  "Olá! Para o Gabinete do Vereador Fabão encaminhar a sua demanda à Saúde com os seus dados pessoais, " +
  "precisamos que você preencha e assine o Termo de Autorização (LGPD) que enviamos junto. " +
  "Pode assinar, tirar uma foto ou escanear e nos devolver por aqui. Qualquer dúvida, é só chamar.";

function normaliza(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Ofício de Saúde / Hospital de Clínicas: precisa do termo quando há dados pessoais. */
export function ehOficioDeSaude(...campos: Array<string | null | undefined>): boolean {
  const t = normaliza(campos.filter(Boolean).join(" "));
  return /\bsaude\b|hospital de clinicas|\bhc\b|\bhc-ufu\b/.test(t);
}

export function temTermoAnexado(anexos: Array<{ nome?: string | null }>): boolean {
  return anexos.some((a) => /termo|autoriza/.test(normaliza(a.nome ?? "")));
}

export const AUDIO_TERMO_BUCKET = "modelos-privados";
export const AUDIO_TERMO_PATH = "termo/explicacao-termo.ogg";
