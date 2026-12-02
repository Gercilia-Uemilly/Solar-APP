import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CONTENT_HEIGHT_EMU,
  groupImagesForTable,
  computeTableRowMetrics,
} from "../../supabase/functions/_shared/anexoLayout";

const LANDSCAPE = { width: 1600, height: 900 };
const PORTRAIT = { width: 900, height: 1600 };

describe("anexoLayout — paginação de fotos com orientações mistas", () => {
  it("mantém todas as linhas dentro da altura útil A4 para 2L+1P, 2L+2P, 1L+3P e 3L+1P", () => {
    const casos = [
      { nome: "2L+1P", imgs: [LANDSCAPE, LANDSCAPE, PORTRAIT], linhasEsperadas: 3 },
      { nome: "2L+2P", imgs: [LANDSCAPE, LANDSCAPE, PORTRAIT, PORTRAIT], linhasEsperadas: 3 },
      { nome: "1L+3P", imgs: [LANDSCAPE, PORTRAIT, PORTRAIT, PORTRAIT], linhasEsperadas: 3 },
      { nome: "3L+1P", imgs: [LANDSCAPE, LANDSCAPE, LANDSCAPE, PORTRAIT], linhasEsperadas: 4 },
      { nome: "4P", imgs: [PORTRAIT, PORTRAIT, PORTRAIT, PORTRAIT], linhasEsperadas: 2 },
      { nome: "2P", imgs: [PORTRAIT, PORTRAIT], linhasEsperadas: 1 },
    ];

    for (const caso of casos) {
      const grupos = groupImagesForTable(caso.imgs);
      expect(grupos.length, caso.nome).toBe(caso.linhasEsperadas);
      const metrics = computeTableRowMetrics(grupos.length, caso.imgs.length > 2);
      expect(metrics.totalTableHeightEmu, caso.nome).toBeLessThan(CONTENT_HEIGHT_EMU);
      expect(metrics.slotMaxHeight, caso.nome).toBeGreaterThan(0);
    }
  });

  it("não cria linha vazia extra de quebra de página na tabela de anexos", () => {
    const src = readFileSync("supabase/functions/add-anexo-images/index.ts", "utf8");
    expect(src).not.toContain("<w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p>");
  });
});