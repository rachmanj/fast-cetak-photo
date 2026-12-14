import { useEffect, useMemo, useRef, useState } from "react";
import { computeLayout } from "./layout";
import {
  DEFAULT_DPI,
  DEFAULT_GAP_MM,
  DPI_PRESETS,
  MSG_COLOR_WARNING,
  MSG_PAPER_PHOTO_MISMATCH,
  MSG_SAVE_SLOW,
  MSG_SIZE_INVALID,
  PHOTO_PRESETS,
  PAPER_PRESETS,
  ROW_OPTIONS,
  parsePositiveMm,
  paperSizeFromPreset,
  photoSizeFromPreset,
  type PaperPresetId,
  type PhotoPresetId,
  type SizeMm,
} from "./presets";
import { renderSheetCanvas, loadImageFromFile } from "./render";
import {
  downloadBlob,
  exportJpeg,
  exportPdf,
  shouldWarnSlowSave,
} from "./export";
import { printSheetCanvas } from "./print";
import "./App.css";

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState("");

  const [photoPreset, setPhotoPreset] = useState<PhotoPresetId>("2x3");
  const [customPhoto, setCustomPhoto] = useState<SizeMm>({
    widthMm: 39,
    heightMm: 59,
  });
  const [customPhotoInput, setCustomPhotoInput] = useState({
    w: "39",
    h: "59",
  });

  const [paperPreset, setPaperPreset] = useState<PaperPresetId>("kuarto");
  const [customPaper, setCustomPaper] = useState<SizeMm>({
    widthMm: 205,
    heightMm: 297,
  });
  const [customPaperInput, setCustomPaperInput] = useState({
    w: "205",
    h: "297",
  });

  const [dpi, setDpi] = useState(DEFAULT_DPI);
  const [rows, setRows] = useState(1);

  const [gapEnabled, setGapEnabled] = useState(false);
  const [gapMm, setGapMm] = useState(DEFAULT_GAP_MM);

  const [grayscale, setGrayscale] = useState(false);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);

  const [sizeError, setSizeError] = useState<string | null>(null);
  const [dismissColorWarn, setDismissColorWarn] = useState(false);

  const previewRef = useRef<HTMLCanvasElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const photoSize = photoSizeFromPreset(photoPreset, customPhoto);
  const paperSize = paperSizeFromPreset(paperPreset, customPaper);

  const effectiveGapMm = gapEnabled ? Math.max(0, gapMm) : 0;

  const layout = useMemo(
    () => computeLayout(photoSize, paperSize, rows, effectiveGapMm),
    [photoSize, paperSize, rows, effectiveGapMm],
  );

  const filters = useMemo(
    () => ({ grayscale, brightness, contrast }),
    [grayscale, brightness, contrast],
  );

  const sheetCanvas = useMemo(() => {
    if (!source || layout.cannotFit) return null;
    return renderSheetCanvas(
      source,
      paperSize,
      photoSize,
      dpi,
      layout.placements,
      filters,
    );
  }, [source, layout.cannotFit, layout.placements, paperSize, photoSize, dpi, filters]);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const maxW = canvas.parentElement?.clientWidth ?? 480;
    const maxH = 520;

    if (!sheetCanvas) {
      canvas.width = maxW;
      canvas.height = 200;
      ctx.fillStyle = "#f4f4f5";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#71717a";
      ctx.font = "14px system-ui, sans-serif";
      ctx.textAlign = "center";
      const msg = source
        ? layout.cannotFit
          ? MSG_PAPER_PHOTO_MISMATCH
          : "Memuat pratinjau…"
        : "Silahkan klik tombol [Buka File] untuk memilih file gambar";
      ctx.fillText(msg, canvas.width / 2, canvas.height / 2);
      return;
    }

    const scale = Math.min(
      maxW / sheetCanvas.width,
      maxH / sheetCanvas.height,
      1,
    );
    canvas.width = Math.floor(sheetCanvas.width * scale);
    canvas.height = Math.floor(sheetCanvas.height * scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sheetCanvas, 0, 0, canvas.width, canvas.height);
  }, [sheetCanvas, source, layout.cannotFit]);

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      const img = await loadImageFromFile(file);
      objectUrlRef.current = img.src;
      setSource(img);
      setFileName(file.name);
      setDismissColorWarn(false);
    } catch {
      setSource(null);
      setFileName("");
      alert("Tidak dapat menata file gambar");
    }
    e.target.value = "";
  }

  function applyCustomPhoto() {
    const w = parsePositiveMm(customPhotoInput.w);
    const h = parsePositiveMm(customPhotoInput.h);
    if (w === null || h === null) {
      setSizeError(MSG_SIZE_INVALID);
      return;
    }
    setCustomPhoto({ widthMm: w, heightMm: h });
    setPhotoPreset("custom");
    setSizeError(null);
  }

  function applyCustomPaper() {
    const w = parsePositiveMm(customPaperInput.w);
    const h = parsePositiveMm(customPaperInput.h);
    if (w === null || h === null) {
      setSizeError(MSG_SIZE_INVALID);
      return;
    }
    setCustomPaper({ widthMm: w, heightMm: h });
    setPaperPreset("custom");
    setSizeError(null);
  }

  async function buildExportCanvas(): Promise<HTMLCanvasElement | null> {
    if (!source || layout.cannotFit) {
      alert(MSG_PAPER_PHOTO_MISMATCH);
      return null;
    }
    return renderSheetCanvas(
      source,
      paperSize,
      photoSize,
      dpi,
      layout.placements,
      filters,
    );
  }

  async function onSaveJpeg() {
    if (shouldWarnSlowSave(paperSize, dpi)) {
      if (!window.confirm(`${MSG_SAVE_SLOW}`)) return;
    }
    const canvas = await buildExportCanvas();
    if (!canvas) return;
    try {
      const blob = await exportJpeg(canvas);
      const base = fileName.replace(/\.[^.]+$/, "") || "cetak";
      downloadBlob(blob, `${base}-sheet.jpg`);
    } catch {
      alert("Tidak dapat menyimpan file");
    }
  }

  async function onPrintDirect() {
    if (shouldWarnSlowSave(paperSize, dpi)) {
      if (!window.confirm(`${MSG_SAVE_SLOW}`)) return;
    }
    const canvas = await buildExportCanvas();
    if (!canvas) return;
    try {
      await printSheetCanvas(canvas, paperSize);
    } catch {
      alert(
        "Tidak dapat membuka dialog cetak. Pilih printer di jendela cetak browser, atau gunakan Simpan PDF.",
      );
    }
  }

  async function onSavePdf() {
    if (shouldWarnSlowSave(paperSize, dpi)) {
      if (!window.confirm(`${MSG_SAVE_SLOW}`)) return;
    }
    const canvas = await buildExportCanvas();
    if (!canvas) return;
    try {
      const bytes = await exportPdf(canvas, paperSize);
      const copy = new Uint8Array(bytes);
      const blob = new Blob([copy], { type: "application/pdf" });
      const base = fileName.replace(/\.[^.]+$/, "") || "cetak";
      downloadBlob(blob, `${base}-sheet.pdf`);
    } catch {
      alert("Tidak dapat menyimpan file");
    }
  }

  return (
    <div className="app">
      <header className="header">
        <h1>FAST — Aplikasi Cetak Foto</h1>
        <p className="subtitle">Tata letak otomatis untuk cetak foto (web)</p>
      </header>

      {!dismissColorWarn && (
        <div className="banner" role="status">
          <span>{MSG_COLOR_WARNING}</span>
          <button
            type="button"
            className="banner-dismiss"
            onClick={() => setDismissColorWarn(true)}
          >
            Tutup
          </button>
        </div>
      )}

      <div className="layout">
        <section className="panel panel-source">
          <h2>Foto sumber</h2>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/bmp,image/x-icon,image/vnd.microsoft.icon,.jpg,.jpeg,.png,.gif,.bmp,.ico"
            className="visually-hidden"
            onChange={onPickFile}
          />
          <button
            type="button"
            className="btn primary"
            onClick={() => fileInputRef.current?.click()}
          >
            Buka File
          </button>
          {fileName && (
            <p className="meta">
              <strong>Nama File:</strong> {fileName}
            </p>
          )}
          <div className="source-preview">
            {source ? (
              <img src={source.src} alt="Pratinjau sumber" />
            ) : (
              <p className="placeholder">Belum ada gambar</p>
            )}
          </div>
        </section>

        <section className="panel panel-controls">
          <h2>Pengaturan</h2>

          <label className="field">
            <span>Ukuran Foto</span>
            <select
              value={photoPreset}
              onChange={(e) => {
                setPhotoPreset(e.target.value as PhotoPresetId);
                setSizeError(null);
              }}
            >
              {PHOTO_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Custom</option>
            </select>
          </label>

          <fieldset className="fieldset">
            <legend>Ukuran Custom — Foto (mm)</legend>
            <div className="row-inputs">
              <input
                aria-label="Lebar foto mm"
                value={customPhotoInput.w}
                onChange={(e) =>
                  setCustomPhotoInput((s) => ({ ...s, w: e.target.value }))
                }
              />
              <span>×</span>
              <input
                aria-label="Tinggi foto mm"
                value={customPhotoInput.h}
                onChange={(e) =>
                  setCustomPhotoInput((s) => ({ ...s, h: e.target.value }))
                }
              />
              <button type="button" className="btn" onClick={applyCustomPhoto}>
                Update
              </button>
            </div>
          </fieldset>

          <label className="field">
            <span>Ukuran Kertas</span>
            <select
              value={paperPreset}
              onChange={(e) =>
                setPaperPreset(e.target.value as PaperPresetId)
              }
            >
              {PAPER_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          {paperPreset === "custom" && (
            <fieldset className="fieldset">
              <legend>Kertas (mm)</legend>
              <div className="row-inputs">
                <input
                  aria-label="Lebar kertas mm"
                  value={customPaperInput.w}
                  onChange={(e) =>
                    setCustomPaperInput((s) => ({ ...s, w: e.target.value }))
                  }
                />
                <span>×</span>
                <input
                  aria-label="Tinggi kertas mm"
                  value={customPaperInput.h}
                  onChange={(e) =>
                    setCustomPaperInput((s) => ({ ...s, h: e.target.value }))
                  }
                />
                <button type="button" className="btn" onClick={applyCustomPaper}>
                  Update
                </button>
              </div>
            </fieldset>
          )}

          <label className="field">
            <span>Resolusi (dpi)</span>
            <input
              type="number"
              min={50}
              max={1200}
              step={1}
              list="dpi-list"
              value={dpi}
              onChange={(e) =>
                setDpi(Math.max(1, Number(e.target.value) || DEFAULT_DPI))
              }
            />
            <datalist id="dpi-list">
              {DPI_PRESETS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </label>

          <label className="field">
            <span>Baris</span>
            <select
              value={rows}
              onChange={(e) => setRows(Number(e.target.value))}
            >
              {ROW_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r === 1 ? "1 Baris" : `${r} Baris`}
                </option>
              ))}
            </select>
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={gapEnabled}
              onChange={(e) => setGapEnabled(e.target.checked)}
            />
            Jarak antar foto (gap)
          </label>

          {gapEnabled && (
            <label className="field">
              <span>Gap (mm)</span>
              <input
                type="number"
                min={0.5}
                max={50}
                step={0.5}
                value={gapMm}
                onChange={(e) =>
                  setGapMm(
                    Math.max(0.5, Number.parseFloat(e.target.value) || DEFAULT_GAP_MM),
                  )
                }
              />
            </label>
          )}

          <p className="stats">
            Kolom: <strong>{layout.columns}</strong> · Baris dipakai:{" "}
            <strong>{layout.rowsUsed}</strong> / {layout.rowsFit} muat · Total
            foto: <strong>{layout.totalPhotos}</strong>
          </p>

          {layout.overflow && source && (
            <p className="warn">{MSG_PAPER_PHOTO_MISMATCH}</p>
          )}
          {sizeError && <p className="warn">{sizeError}</p>}

          <label className="check">
            <input
              type="checkbox"
              checked={grayscale}
              onChange={(e) => setGrayscale(e.target.checked)}
            />
            Hitam Putih
          </label>

          <label className="field slider">
            <span>Brightness ({brightness})</span>
            <input
              type="range"
              min={-100}
              max={100}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
            />
          </label>

          <label className="field slider">
            <span>Contrast ({contrast})</span>
            <input
              type="range"
              min={-100}
              max={100}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
            />
          </label>

          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!source || layout.cannotFit}
              onClick={onPrintDirect}
            >
              Cetak
            </button>
            <button
              type="button"
              className="btn"
              disabled={!source || layout.cannotFit}
              onClick={onSaveJpeg}
            >
              Simpan
            </button>
            <button
              type="button"
              className="btn"
              disabled={!source || layout.cannotFit}
              onClick={onSavePdf}
            >
              Simpan PDF
            </button>
          </div>
        </section>

        <section className="panel panel-sheet">
          <h2>Pratinjau kertas</h2>
          <canvas ref={previewRef} className="sheet-preview" />
        </section>
      </div>
    </div>
  );
}