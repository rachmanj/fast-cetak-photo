import type { SizeMm } from "./presets";

export type CellPlacement = {
  col: number;
  row: number;
  xMm: number;
  yMm: number;
};

export type LayoutResult = {
  columns: number;
  rowsFit: number;
  rowsUsed: number;
  totalPhotos: number;
  placements: CellPlacement[];
  overflow: boolean;
  cannotFit: boolean;
};

function maxCellsAlongAxis(
  paperLen: number,
  cellLen: number,
  gapMm: number,
): number {
  if (cellLen <= 0 || paperLen < cellLen) return 0;
  if (gapMm <= 0) return Math.floor(paperLen / cellLen);
  return Math.floor((paperLen + gapMm) / (cellLen + gapMm));
}

function axisExtent(cells: number, cellLen: number, gapMm: number): number {
  if (cells <= 0) return 0;
  return cells * cellLen + (cells - 1) * gapMm;
}

export function computeLayout(
  photo: SizeMm,
  paper: SizeMm,
  rowsRequested: number,
  gapMm = 0,
): LayoutResult {
  const gap = Math.max(0, gapMm);
  const columns = maxCellsAlongAxis(paper.widthMm, photo.widthMm, gap);
  const rowsFit = maxCellsAlongAxis(paper.heightMm, photo.heightMm, gap);

  const cannotFit = columns < 1 || rowsFit < 1;
  const effectiveRowsFit = cannotFit ? 0 : rowsFit;
  const rowsUsed = cannotFit
    ? 0
    : Math.min(Math.max(1, rowsRequested), rowsFit);

  const widthUsed = axisExtent(columns, photo.widthMm, gap);
  const heightUsed = axisExtent(rowsUsed, photo.heightMm, gap);
  const heightMax = axisExtent(rowsFit, photo.heightMm, gap);

  const overflow =
    cannotFit ||
    rowsRequested > rowsFit ||
    widthUsed > paper.widthMm + 1e-6 ||
    heightMax > paper.heightMm + 1e-6 ||
    heightUsed > paper.heightMm + 1e-6;

  const pitchW = photo.widthMm + gap;
  const pitchH = photo.heightMm + gap;

  const placements: CellPlacement[] = [];
  if (!cannotFit) {
    for (let row = 0; row < rowsUsed; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        placements.push({
          col,
          row,
          xMm: col * pitchW,
          yMm: row * pitchH,
        });
      }
    }
  }

  return {
    columns,
    rowsFit: effectiveRowsFit,
    rowsUsed,
    totalPhotos: placements.length,
    placements,
    overflow,
    cannotFit,
  };
}