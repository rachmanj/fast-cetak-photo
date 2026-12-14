import { PDFDocument } from "pdf-lib";
import { mmToPx, type SizeMm } from "./presets";

const MM_TO_PT = 72 / 25.4;

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportJpeg(
  canvas: HTMLCanvasElement,
  quality = 0.92,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Tidak dapat menyimpan file"));
      },
      "image/jpeg",
      quality,
    );
  });
}

export async function exportPdf(
  canvas: HTMLCanvasElement,
  paper: SizeMm,
): Promise<Uint8Array> {
  const widthPt = paper.widthMm * MM_TO_PT;
  const heightPt = paper.heightMm * MM_TO_PT;

  const jpegBlob = await exportJpeg(canvas, 0.92);
  const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([widthPt, heightPt]);
  const img = await pdf.embedJpg(jpegBytes);
  page.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt });

  return pdf.save();
}

export function shouldWarnSlowSave(paper: SizeMm, dpi: number): boolean {
  const pixels = mmToPx(paper.widthMm, dpi) * mmToPx(paper.heightMm, dpi);
  return pixels > 20_000_000 || dpi >= 600;
}