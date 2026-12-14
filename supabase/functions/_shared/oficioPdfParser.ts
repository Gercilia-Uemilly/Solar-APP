// Leitura do texto de um PDF de ofício já emitido (formato "Ofício GVF nº N/ANO").
// Sem dependências: roda em Deno (edge function) e no Vitest.

export interface OficioLido {
  n: number;
  ano: number;
  numero: string; // "Ofício GVF n° 2551/2026" (mesmo formato do Solar)
  data: string | null; // AAAA-MM-DD
  destinatario: string;
  assunto: string;
}

const MESES: Record<string, number> = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const limpa = (s: string) => s.replace(/\s+/g, " ").trim();

export function formatarNumero(n: number, ano: number): string {
  return `Ofício GVF n° ${n}/${ano}`;
}

export function numeroDoTexto(texto: string): { n: number; ano: number } | null {
  const m = texto.match(/Of[ií]cio\s+GVF\s+n[º°o.]*\s*(\d{1,5})\s*\/\s*(20\d{2})/i);
  return m ? { n: Number(m[1]), ano: Number(m[2]) } : null;
}

export function numeroDoNomeArquivo(nome: string): { n: number; ano: number } | null {
  const m = nome.match(/(\d{1,5})\s*[-_/]\s*(20\d{2})/);
  return m ? { n: Number(m[1]), ano: Number(m[2]) } : null;
}

export function lerOficio(texto: string, nomeArquivo = ""): OficioLido | null {
  const num = numeroDoTexto(texto) ?? numeroDoNomeArquivo(nomeArquivo);
  if (!num) return null;

  let data: string | null = null;
  let fimData = 0;
  const d = texto.match(/Uberl[âa]ndia,?\s*(\d{1,2})\s*(?:º|°)?\s+de\s+([A-Za-zçÇãÃéÉ]+)\s+de\s+(\d{4})/i);
  if (d) {
    const mes = MESES[norm(d[2])];
    if (mes) data = `${d[3]}-${String(mes).padStart(2, "0")}-${d[1].padStart(2, "0")}`;
    fimData = (d.index ?? 0) + d[0].length;
  }

  let assunto = "";
  let destinatario = "";
  const a = texto.match(/Assunto:\s*([\s\S]*?)(?:\n\s*\n|$)/i);
  if (a) {
    assunto = limpa(a[1]).slice(0, 500);
    const inicioAssunto = a.index ?? texto.length;
    if (inicioAssunto > fimData) {
      destinatario = limpa(texto.slice(fimData, inicioAssunto).replace(/^[.\s]+/, "")).slice(0, 400);
    }
  }

  return {
    n: num.n,
    ano: num.ano,
    numero: formatarNumero(num.n, num.ano),
    data,
    destinatario: destinatario || "Não identificado",
    assunto: assunto || "Sem assunto (importado)",
  };
}

export type StatusImportado = "Impresso" | "Protocolado" | "Respondido";

export function statusDaPasta(nomePasta: string): StatusImportado | null {
  const n = norm(nomePasta);
  if (n.includes("impress")) return "Impresso";
  if (n.includes("protocol")) return "Protocolado";
  if (n.includes("respond")) return "Respondido";
  return null;
}
