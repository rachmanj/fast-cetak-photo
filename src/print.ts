import type { SizeMm } from "./presets";

const MSG_PRINT_UNAVAILABLE =
  "Tidak dapat membuka dialog cetak. Coba Simpan PDF atau periksa pengaturan printer.";

export function printSheetCanvas(
  canvas: HTMLCanvasElement,
  paper: SizeMm,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText =
      "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;";
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = iframe.contentDocument ?? win?.document;
    if (!win || !doc) {
      iframe.remove();
      reject(new Error(MSG_PRINT_UNAVAILABLE));
      return;
    }

    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      iframe.remove();
      resolve();
    };

    const w = paper.widthMm;
    const h = paper.heightMm;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8" />
<style>
  @page { size: ${w}mm ${h}mm; margin: 0; }
  @media print {
    html, body { width: ${w}mm; height: ${h}mm; margin: 0; padding: 0; }
    img { width: ${w}mm; height: ${h}mm; display: block; }
  }
  @media screen {
    body { margin: 0; }
    img { width: 100vw; max-width: ${w}mm; }
  }
</style></head>
<body><img id="sheet" alt="" /></body></html>`);
    doc.close();

    const img = doc.getElementById("sheet") as HTMLImageElement | null;
    if (!img) {
      iframe.remove();
      reject(new Error(MSG_PRINT_UNAVAILABLE));
      return;
    }

    let printStarted = false;
    const startPrint = () => {
      if (printStarted) return;
      printStarted = true;
      win.onafterprint = cleanup;
      try {
        win.focus();
        win.print();
      } catch {
        finished = true;
        iframe.remove();
        reject(new Error(MSG_PRINT_UNAVAILABLE));
        return;
      }
      window.setTimeout(cleanup, 120_000);
    };

    img.onload = startPrint;
    img.onerror = () => {
      iframe.remove();
      reject(new Error(MSG_PRINT_UNAVAILABLE));
    };
    img.src = dataUrl;
    if (img.complete) startPrint();
  });
}