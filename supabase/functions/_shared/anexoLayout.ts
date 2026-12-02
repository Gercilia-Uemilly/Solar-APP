export const CONTENT_WIDTH_EMU = 5_760_000;  // 16cm
export const CONTENT_HEIGHT_EMU = 8_892_000; // 24.7cm
export const MAX_SINGLE_HEIGHT = 7_200_000;  // ~20cm max for single image
export const MAX_SIDE_WIDTH = 2_700_000;     // ~7.5cm per image side by side
export const MAX_SIDE_HEIGHT = 7_200_000;    // ~20cm max height for side by side
export const MAX_GRID_HEIGHT = 4_140_000;    // ~11.5cm max per image in grid
export const IMG_GAP_EMU = 144_000;          // 0.4cm gap
export const TABLE_HEIGHT_SAFETY_EMU = 270_000; // ~0.75cm margin to prevent row overflow
export const EMU_PER_TWIP = 635;
export const TABLE_COL_WIDTH_EMU = Math.floor(CONTENT_WIDTH_EMU / 2);

export interface ImageDims {
  width: number;
  height: number;
}

export function isLandscape(w: number, h: number): boolean {
  return w >= h;
}

/**
 * Agrupa imagens em linhas de tabela:
 * - Em modo grade (3-4 imagens): paisagem ocupa linha inteira; retratos vão em pares.
 * - Em modo lado a lado (2 imagens): par único.
 */
export function groupImagesForTable<T extends ImageDims>(images: T[]): T[][] {
  const isGrid = images.length > 2;
  const groups: T[][] = [];
  if (isGrid) {
    let pending: T[] = [];
    for (const img of images) {
      if (isLandscape(img.width, img.height)) {
        groups.push([img]);
      } else {
        pending.push(img);
        if (pending.length === 2) {
          groups.push(pending);
          pending = [];
        }
      }
    }
    if (pending.length) groups.push(pending);
  } else {
    for (let i = 0; i < images.length; i += 2) {
      groups.push(images.slice(i, i + 2));
    }
  }
  return groups;
}

/**
 * Calcula altura máxima de cada slot e altura fixa da linha em twips,
 * garantindo que todas as linhas caibam em uma única página A4 sem transbordar.
 */
export function computeTableRowMetrics(rowCount: number, isGrid: boolean): {
  slotMaxHeight: number;
  rowHeightTwips: number;
  totalTableHeightEmu: number;
} {
  const rows = Math.max(1, rowCount);
  const availableHeight = CONTENT_HEIGHT_EMU - TABLE_HEIGHT_SAFETY_EMU;
  const fitRowHeight = Math.floor((availableHeight - IMG_GAP_EMU * rows) / rows);
  const slotMaxHeight = Math.min(isGrid ? MAX_GRID_HEIGHT : MAX_SIDE_HEIGHT, fitRowHeight);
  const rowHeightTwips = Math.floor((slotMaxHeight + IMG_GAP_EMU) / EMU_PER_TWIP);
  const totalTableHeightEmu = rows * rowHeightTwips * EMU_PER_TWIP;
  return { slotMaxHeight, rowHeightTwips, totalTableHeightEmu };
}