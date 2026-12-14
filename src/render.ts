import { mmToPx, type SizeMm } from "./presets";
import type { CellPlacement } from "./layout";

export type FilterSettings = {
  grayscale: boolean;
  brightness: number;
  contrast: number;
};

export async function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Tidak dapat menata file gambar"));
    };
    el.src = url;
  });
  return img;
}

function shouldRotateToFit(
  imgW: number,
  imgH: number,
  cellW: number,
  cellH: number,
): boolean {
  const imgLandscape = imgW >= imgH;
  const cellLandscape = cellW >= cellH;
  return imgLandscape !== cellLandscape;
}

function drawImageContained(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  imgW: number,
  imgH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  let w = imgW;
  let h = imgH;
  let rotate = shouldRotateToFit(imgW, imgH, dw, dh);
  if (rotate) [w, h] = [h, w];

  const scale = Math.min(dw / w, dh / h);
  const drawW = w * scale;
  const drawH = h * scale;
  const ox = dx + (dw - drawW) / 2;
  const oy = dy + (dh - drawH) / 2;

  ctx.save();
  if (rotate) {
    ctx.translate(ox + drawW / 2, oy + drawH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -drawH / 2, -drawW / 2, drawH, drawW);
  } else {
    ctx.drawImage(img, ox, oy, drawW, drawH);
  }
  ctx.restore();
}

export function applyFiltersToImageData(
  imageData: ImageData,
  settings: FilterSettings,
): void {
  const { data } = imageData;
  const brightness = (settings.brightness / 100) * 128;
  const contrastFactor =
    settings.contrast >= 0
      ? 1 + settings.contrast / 100
      : 1 / (1 - settings.contrast / 100);

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (settings.grayscale) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = gray;
    }

    r = (r - 128) * contrastFactor + 128 + brightness;
    g = (g - 128) * contrastFactor + 128 + brightness;
    b = (b - 128) * contrastFactor + 128 + brightness;

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function buildFilteredTile(
  source: HTMLImageElement,
  cellPxW: number,
  cellPxH: number,
  filters: FilterSettings,
): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = cellPxW;
  tile.height = cellPxH;
  const tctx = tile.getContext("2d");
  if (!tctx) throw new Error("Canvas tidak tersedia");

  tctx.fillStyle = "#ffffff";
  tctx.fillRect(0, 0, cellPxW, cellPxH);

  const temp = document.createElement("canvas");
  temp.width = cellPxW;
  temp.height = cellPxH;
  const tempCtx = temp.getContext("2d");
  if (!tempCtx) throw new Error("Canvas tidak tersedia");

  drawImageContained(
    tempCtx,
    source,
    source.naturalWidth,
    source.naturalHeight,
    0,
    0,
    cellPxW,
    cellPxH,
  );

  const id = tempCtx.getImageData(0, 0, cellPxW, cellPxH);
  if (filters.grayscale || filters.brightness !== 0 || filters.contrast !== 0) {
    applyFiltersToImageData(id, filters);
  }
  tempCtx.putImageData(id, 0, 0);
  tctx.drawImage(temp, 0, 0);
  return tile;
}

export function renderSheetCanvas(
  source: HTMLImageElement,
  paper: SizeMm,
  photo: SizeMm,
  dpi: number,
  placements: CellPlacement[],
  filters: FilterSettings,
): HTMLCanvasElement {
  const widthPx = mmToPx(paper.widthMm, dpi);
  const heightPx = mmToPx(paper.heightMm, dpi);
  const cellPxW = mmToPx(photo.widthMm, dpi);
  const cellPxH = mmToPx(photo.heightMm, dpi);

  const canvas = document.createElement("canvas");
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, widthPx, heightPx);

  if (placements.length === 0) return canvas;

  const tile = buildFilteredTile(source, cellPxW, cellPxH, filters);

  for (const p of placements) {
    const x = mmToPx(p.xMm, dpi);
    const y = mmToPx(p.yMm, dpi);
    ctx.drawImage(tile, x, y, cellPxW, cellPxH);
  }

  return canvas;
}