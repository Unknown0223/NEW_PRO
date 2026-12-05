import type { ExpeditorLoading520Document } from "./expeditor-loading-520-document";

export type NakladnoyPreviewCell = {
  v: string;
  bold?: boolean;
  bg?: string;
  align?: "left" | "center" | "right";
  skip?: boolean;
  colSpan?: number;
  rowSpan?: number;
  /** Excelda katakda chegara (border) yo‘q. */
  noBorder?: boolean;
  /** Excel wrapText (sahifalangan varaqlarda). */
  wrap?: boolean;
  /** Shrift o‘lchami, pt (sahifalangan varaqlarda). */
  fs?: number;
};

/** Excel floating image (masalan 2.1.7 Yandex QR) — virtual preview uchun. */
export type NakladnoyPreviewImage = {
  /** 0-based kolonka */
  col: number;
  /** 0-based qator */
  row: number;
  colSpan: number;
  rowSpan: number;
  /** Ustun ichidagi chap offset (0..1 ulush); QR kub markazi uchun. */
  colOffsetFrac?: number;
  dataUrl: string;
};

export type NakladnoyPreviewPage = {
  sheetName: string;
  kind: "structured-520" | "grid";
  loading520?: ExpeditorLoading520Document;
  grid?: {
    colCount: number;
    rows: NakladnoyPreviewCell[][];
    /** Excel qo‘lda sahifa bo‘linishlari: shu indeksli qatordan keyin yangi qog‘oz (0-based). */
    pageBreakAfterRows?: number[];
    /** Kolonka kengliklari (px, Excel bo‘yicha). */
    colWidthsPx?: number[];
    /** Qator balandliklari (pt). */
    rowHeightsPt?: number[];
    /** Floating rasmlar (QR va h.k.). */
    images?: NakladnoyPreviewImage[];
  };
};

export type NakladnoyPreviewResponse = {
  label: string;
  filename: string;
  pages: NakladnoyPreviewPage[];
};
