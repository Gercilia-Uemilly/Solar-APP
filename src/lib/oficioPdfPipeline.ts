/**
 * Composição do PDF do ofício (download, impressão e envio ao Drive).
 *
 * O Word enviado ao conversor leva SÓ o texto do ofício. As fotos e os anexos
 * em PDF são acrescentados depois pelo próprio Solar, em página(s) própria(s),
 * para que a paginação seja a mesma em qualquer conversor. (O conversor do
 * Google Docs ignora o `pageBreakBefore` das tabelas de fotos e colava as
 * imagens na assinatura, criando uma página extra.)
 */
export interface OficioPdfPipelineDeps {
  /** Word do ofício, sem fotos. */
  buildWordWithoutAnexos: () => Promise<Blob>;
  /** Converte o Word em PDF (conversor externo). */
  convertWordToPdf: (word: Blob) => Promise<Blob>;
  /** Acrescenta fotos (grade, em página própria) e PDFs ao final. */
  mergeAnexos: (pdfBytes: Uint8Array, anexos: File[]) => Promise<Uint8Array>;
}

export async function composeOficioPdf(
  deps: OficioPdfPipelineDeps,
  anexos: File[],
): Promise<Blob> {
  const word = await deps.buildWordWithoutAnexos();
  const pdfBlob = await deps.convertWordToPdf(word);

  if (anexos.length === 0) return pdfBlob;

  const pdfBytes = new Uint8Array(await pdfBlob.arrayBuffer());
  const merged = await deps.mergeAnexos(pdfBytes, anexos);
  return new Blob([merged.buffer as ArrayBuffer], { type: "application/pdf" });
}
