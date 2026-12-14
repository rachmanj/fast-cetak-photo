export type SizeMm = { widthMm: number; heightMm: number };

export const MSG_SIZE_INVALID = "Panjang dan lebar harus lebih dari 0 mm";
export const MSG_PAPER_PHOTO_MISMATCH =
  "Ukuran kertas tidak sesuai dengan ukuran foto.";
export const MSG_COLOR_WARNING =
  "Tampilan warna di monitor belum tentu sama dengan hasil cetakan di printer.";
export const MSG_SAVE_SLOW =
  "Menyimpan seukuran kertas memerlukan waktu yang lama. Yakin untuk menyimpan?";

export const DPI_PRESETS = [100, 150, 200, 300, 600] as const;
export const DEFAULT_DPI = 300;
export const DEFAULT_GAP_MM = 2;

export type PhotoPresetId =
  | "2x3"
  | "3x4"
  | "4x6"
  | "1R"
  | "2R"
  | "3R"
  | "4R"
  | "5R"
  | "6R"
  | "8R"
  | "8R+"
  | "custom";

export const PHOTO_PRESETS: { id: PhotoPresetId; label: string; size: SizeMm }[] = [
  { id: "2x3", label: "2 X 3", size: { widthMm: 19, heightMm: 29 } },
  { id: "3x4", label: "3 X 4", size: { widthMm: 29, heightMm: 39 } },
  { id: "4x6", label: "4 X 6", size: { widthMm: 39, heightMm: 59 } },
  { id: "1R", label: "1 - R", size: { widthMm: 49, heightMm: 69 } },
  { id: "2R", label: "2 - R", size: { widthMm: 59, heightMm: 84 } },
  { id: "3R", label: "3 - R", size: { widthMm: 87, heightMm: 125 } },
  { id: "4R", label: "4 - R", size: { widthMm: 100, heightMm: 150 } },
  { id: "5R", label: "5 - R", size: { widthMm: 126, heightMm: 177 } },
  { id: "6R", label: "6 - R", size: { widthMm: 151, heightMm: 202 } },
  { id: "8R", label: "8 - R", size: { widthMm: 202, heightMm: 253 } },
  { id: "8R+", label: "8 - R+", size: { widthMm: 214, heightMm: 296 } },
];

export type PaperPresetId = "kuarto" | "canon4r" | "custom";

export const PAPER_PRESETS: {
  id: PaperPresetId;
  label: string;
  size: SizeMm;
}[] = [
  {
    id: "kuarto",
    label: "Kuarto-A4 20,5 x 29,7 (cm)",
    size: { widthMm: 205, heightMm: 297 },
  },
  {
    id: "canon4r",
    label: "Canon-4R 10,2 x 15,2 (cm)",
    size: { widthMm: 102, heightMm: 152 },
  },
  {
    id: "custom",
    label: "Custom",
    size: { widthMm: 205, heightMm: 297 },
  },
];

export const ROW_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function mmToPx(mm: number, dpi: number): number {
  return Math.round((mm / 25.4) * dpi);
}

export function parsePositiveMm(value: string): number | null {
  const n = Number.parseFloat(value.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function photoSizeFromPreset(
  presetId: PhotoPresetId,
  custom: SizeMm,
): SizeMm {
  if (presetId === "custom") return custom;
  const found = PHOTO_PRESETS.find((p) => p.id === presetId);
  return found?.size ?? custom;
}

export function paperSizeFromPreset(
  presetId: PaperPresetId,
  custom: SizeMm,
): SizeMm {
  if (presetId === "custom") return custom;
  const found = PAPER_PRESETS.find((p) => p.id === presetId);
  return found?.size ?? custom;
}