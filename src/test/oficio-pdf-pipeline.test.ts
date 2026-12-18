import { describe, expect, it, vi } from "vitest";
import { Blob as NodeBlob, File as NodeFile } from "node:buffer";
import { PDFDocument } from "pdf-lib";
import { composeOficioPdf } from "@/lib/oficioPdfPipeline";
import { mergePdfWithAnexos } from "@/lib/mergePdfAnexos";

// jsdom não implementa arrayBuffer nos arquivos; usa as APIs completas do Node.
vi.stubGlobal("Blob", NodeBlob);
vi.stubGlobal("File", NodeFile);

// PNG 1x1 válido, suficiente para o pdf-lib incorporar como foto.
const PNG_1X1 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const foto = (nome: string) =>
  new File([Uint8Array.from(atob(PNG_1X1), (c) => c.charCodeAt(0))], nome, { type: "image/png" });

async function pdfComPaginas(paginas: number): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < paginas; i++) doc.addPage([595.28, 841.89]);
  return new Blob([(await doc.save()).buffer as ArrayBuffer], { type: "application/pdf" });
}

async function contarPaginas(blob: Blob): Promise<number> {
  return (await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()))).getPageCount();
}

describe("composeOficioPdf — fotos em página própria, em qualquer conversor", () => {
  it("converte o Word sem fotos e anexa as fotos depois, uma única vez", async () => {
    const word = new Blob(["docx"]);
    const buildWordWithoutAnexos = vi.fn(async () => word);
    const convertWordToPdf = vi.fn(async () => pdfComPaginas(2));
    const mergeAnexos = vi.fn(mergePdfWithAnexos);
    const fotos = [foto("a.png"), foto("b.png"), foto("c.png")];

    const pdf = await composeOficioPdf({ buildWordWithoutAnexos, convertWordToPdf, mergeAnexos }, fotos);

    expect(buildWordWithoutAnexos).toHaveBeenCalledTimes(1);
    expect(convertWordToPdf).toHaveBeenCalledWith(word);
    expect(mergeAnexos).toHaveBeenCalledTimes(1);
    expect(mergeAnexos.mock.calls[0][1]).toEqual(fotos);
    expect(pdf.type).toBe("application/pdf");
  });

  it("ofício de 2 páginas de texto + 3 fotos = 3 páginas (fotos na última, sozinhas)", async () => {
    const pdf = await composeOficioPdf(
      {
        buildWordWithoutAnexos: async () => new Blob(["docx"]),
        convertWordToPdf: async () => pdfComPaginas(2),
        mergeAnexos: mergePdfWithAnexos,
      },
      [foto("a.png"), foto("b.png"), foto("c.png")],
    );
    expect(await contarPaginas(pdf)).toBe(3);
  });

  it("até 4 fotos por página: 5 fotos ocupam 2 páginas depois do texto", async () => {
    const pdf = await composeOficioPdf(
      {
        buildWordWithoutAnexos: async () => new Blob(["docx"]),
        convertWordToPdf: async () => pdfComPaginas(1),
        mergeAnexos: mergePdfWithAnexos,
      },
      Array.from({ length: 5 }, (_, i) => foto(`f${i}.png`)),
    );
    expect(await contarPaginas(pdf)).toBe(1 + 2);
  });

  it("sem anexos devolve o PDF convertido como veio, sem remontar", async () => {
    const convertido = await pdfComPaginas(2);
    const mergeAnexos = vi.fn(mergePdfWithAnexos);

    const pdf = await composeOficioPdf(
      {
        buildWordWithoutAnexos: async () => new Blob(["docx"]),
        convertWordToPdf: async () => convertido,
        mergeAnexos,
      },
      [],
    );

    expect(pdf).toBe(convertido);
    expect(mergeAnexos).not.toHaveBeenCalled();
  });
});
