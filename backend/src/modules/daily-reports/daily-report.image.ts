import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  formatReportDate,
  type KassaSheet,
  type PieceCell,
  type SalesSheet
} from "./daily-report.pure";

const C = {
  page: "#F4F1EC",
  card: "#FFFFFF",
  ink: "#1C2430",
  muted: "#5B6573",
  line: "#D9D3C7",
  head: "#E7E2D8",
  kirim: "#D7EFE2",
  naxt: "#D7E6F4",
  debt: "#F3E4D4",
  total: "#FFE7A8",
  banner: "#EFEAE1",
  title: "#0F172A"
};

const FONT_FAMILY = "ReportSans";

function resolveFontFile(fileName: string): string | null {
  const candidates = [
    path.join(process.cwd(), "assets", "fonts", fileName),
    path.join(__dirname, "..", "..", "..", "..", "assets", "fonts", fileName),
    path.join("/usr/share/fonts/truetype/dejavu", fileName)
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

let cachedFontCss: string | null = null;

function fontFaceCss(): string {
  if (cachedFontCss != null) return cachedFontCss;
  const regular = resolveFontFile("DejaVuSans.ttf");
  const bold = resolveFontFile("DejaVuSans-Bold.ttf");
  if (!regular || !bold) {
    cachedFontCss = "";
    return cachedFontCss;
  }
  const regularB64 = fs.readFileSync(regular).toString("base64");
  const boldB64 = fs.readFileSync(bold).toString("base64");
  cachedFontCss = [
    `<defs><style type="text/css"><![CDATA[`,
    `@font-face{font-family:'${FONT_FAMILY}';src:url(data:font/ttf;base64,${regularB64}) format('truetype');font-weight:400 500;}`,
    `@font-face{font-family:'${FONT_FAMILY}';src:url(data:font/ttf;base64,${boldB64}) format('truetype');font-weight:600 700;}`,
    `]]></style></defs>`
  ].join("");
  return cachedFontCss;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatMoneyCell(value: number | null): string {
  if (value == null) return "—";
  return Math.round(value)
    .toLocaleString("ru-RU")
    .replace(/\u00A0/g, " ")
    .replace(/,/g, " ");
}

function pieceOf(cell: PieceCell | undefined, side: "naqt" | "konsignatsiya"): number | null {
  const n = cell?.[side] ?? 0;
  return n > 0 ? n : null;
}

type Cell = { text: string; fill: string; bold?: boolean; align?: "left" | "right" | "center" };

function cellSvg(x: number, y: number, w: number, h: number, cell: Cell): string {
  const align = cell.align ?? "left";
  const pad = 10;
  const tx =
    align === "right" ? x + w - pad : align === "center" ? x + w / 2 : x + pad;
  const anchor = align === "right" ? "end" : align === "center" ? "middle" : "start";
  const weight = cell.bold ? "700" : "500";
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${cell.fill}" stroke="${C.line}" stroke-width="1"/>`,
    `<text x="${tx}" y="${y + h / 2 + 5}" text-anchor="${anchor}" font-family="${FONT_FAMILY}, DejaVu Sans, sans-serif" font-size="13" font-weight="${weight}" fill="${C.ink}">${esc(cell.text)}</text>`
  ].join("");
}

function banner(x: number, y: number, w: number, h: number, title: string, subtitle: string): string {
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${C.banner}"/>`,
    `<text x="${x + w / 2}" y="${y + 28}" text-anchor="middle" font-family="${FONT_FAMILY}, DejaVu Sans, sans-serif" font-size="20" font-weight="700" fill="${C.title}">${esc(title)}</text>`,
    `<text x="${x + w / 2}" y="${y + 50}" text-anchor="middle" font-family="${FONT_FAMILY}, DejaVu Sans, sans-serif" font-size="13" font-weight="500" fill="${C.muted}">${esc(subtitle)}</text>`
  ].join("");
}

function tableBlock(
  originX: number,
  originY: number,
  colWidths: number[],
  rows: Cell[][]
): { svg: string; width: number; height: number } {
  const rowH = 34;
  const width = colWidths.reduce((s, n) => s + n, 0);
  const height = rows.length * rowH;
  const parts: string[] = [];
  rows.forEach((row, ri) => {
    let x = originX;
    const y = originY + ri * rowH;
    row.forEach((cell, ci) => {
      const w = colWidths[ci] ?? 80;
      parts.push(cellSvg(x, y, w, rowH, cell));
      x += w;
    });
  });
  return { svg: parts.join(""), width, height };
}

export function buildKassaSvg(iso: string, sheet: KassaSheet): string {
  const cols = [48, 150, 150, 130, 160];
  const rows: Cell[][] = [
    [
      { text: "№", fill: C.head, bold: true, align: "center" },
      { text: "Филиал", fill: C.head, bold: true },
      { text: "Кирим Касса", fill: C.kirim, bold: true, align: "right" },
      { text: "Naxt", fill: C.naxt, bold: true, align: "right" },
      { text: "Дебиторка", fill: C.debt, bold: true, align: "right" }
    ],
    ...sheet.rows.map((row) => [
      { text: String(row.n), fill: "#FFFFFF", align: "center" as const },
      { text: row.branch, fill: "#FFFFFF" },
      { text: formatMoneyCell(row.kirim), fill: "#FFFFFF", align: "right" as const },
      { text: formatMoneyCell(row.naxt), fill: "#FFFFFF", align: "right" as const },
      { text: formatMoneyCell(row.debt), fill: "#FFFFFF", align: "right" as const }
    ]),
    [
      { text: "", fill: C.total, bold: true },
      { text: "Итого", fill: C.total, bold: true },
      { text: formatMoneyCell(sheet.totals.kirim || null), fill: C.total, bold: true, align: "right" },
      { text: formatMoneyCell(sheet.totals.naxt || null), fill: C.total, bold: true, align: "right" },
      { text: formatMoneyCell(sheet.totals.debt || null), fill: C.total, bold: true, align: "right" }
    ]
  ];
  const pad = 28;
  const bannerH = 64;
  const gap = 18;
  const table = tableBlock(pad, pad + bannerH + gap, cols, rows);
  const width = Math.max(table.width + pad * 2, 640);
  const height = pad + bannerH + gap + table.height + pad;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    fontFaceCss(),
    `<rect width="${width}" height="${height}" fill="${C.page}"/>`,
    `<rect x="12" y="12" width="${width - 24}" height="${height - 24}" rx="16" fill="${C.card}"/>`,
    banner(pad, pad, table.width, bannerH, formatReportDate(iso), "Kassa hisoboti"),
    table.svg,
    `</svg>`
  ].join("");
}

export function buildSalesSvg(iso: string, sheet: SalesSheet): string {
  const moneyCols = [160, 150, 150];
  const moneyRows: Cell[][] = [
    [
      { text: "Filial", fill: C.head, bold: true },
      { text: "Savdo", fill: C.head, bold: true, align: "right" },
      { text: "Kirim", fill: C.kirim, bold: true, align: "right" }
    ],
    ...sheet.moneyRows.map((row) => [
      { text: row.branch, fill: "#FFFFFF" },
      { text: formatMoneyCell(row.savdo), fill: "#FFFFFF", align: "right" as const },
      { text: formatMoneyCell(row.kirim), fill: C.kirim, align: "right" as const }
    ]),
    [
      { text: "Итого", fill: C.total, bold: true },
      { text: formatMoneyCell(sheet.moneyTotals.savdo || null), fill: C.total, bold: true, align: "right" },
      { text: formatMoneyCell(sheet.moneyTotals.kirim || null), fill: C.total, bold: true, align: "right" }
    ]
  ];

  const catCount = Math.max(1, sheet.categories.length);
  const branchW = 160;
  const longestCat = sheet.categories.reduce((m, c) => Math.max(m, c.length), 8);
  const sideW = Math.max(92, Math.min(130, Math.ceil(longestCat * 7.2)));
  const pieceCols = [branchW, ...Array.from({ length: catCount * 2 }, () => sideW)];
  const head1: Cell[] = [{ text: "Tovarlar, dona", fill: C.head, bold: true }];
  const head2: Cell[] = [{ text: "Filial", fill: C.head, bold: true }];
  sheet.categories.forEach((category) => {
    head1.push({ text: category, fill: C.head, bold: true, align: "center" });
    head1.push({ text: "", fill: C.head });
    head2.push({ text: "Naqt", fill: C.naxt, bold: true, align: "center" });
    head2.push({ text: "Konsignatsiya", fill: C.debt, bold: true, align: "center" });
  });
  if (sheet.categories.length === 0) {
    head1.push({ text: "—", fill: C.head, bold: true, align: "center" });
    head1.push({ text: "", fill: C.head });
    head2.push({ text: "Naqt", fill: C.naxt, bold: true, align: "center" });
    head2.push({ text: "Konsignatsiya", fill: C.debt, bold: true, align: "center" });
  }

  const pieceBody: Cell[][] = sheet.pieceRows.map((row) => {
    const cells: Cell[] = [{ text: row.branch, fill: "#FFFFFF", bold: true }];
    const cats = sheet.categories.length ? sheet.categories : ["—"];
    for (const category of cats) {
      const cell = row.cells[category];
      cells.push({ text: formatMoneyCell(pieceOf(cell, "naqt")), fill: "#FFFFFF", align: "right" });
      cells.push({
        text: formatMoneyCell(pieceOf(cell, "konsignatsiya")),
        fill: "#FFFFFF",
        align: "right"
      });
    }
    return cells;
  });
  const pieceTotal: Cell[] = [{ text: "Итого", fill: C.total, bold: true }];
  const cats = sheet.categories.length ? sheet.categories : ["—"];
  for (const category of cats) {
    const total = sheet.pieceTotals[category];
    pieceTotal.push({
      text: formatMoneyCell(pieceOf(total, "naqt")),
      fill: C.total,
      bold: true,
      align: "right"
    });
    pieceTotal.push({
      text: formatMoneyCell(pieceOf(total, "konsignatsiya")),
      fill: C.total,
      bold: true,
      align: "right"
    });
  }

  const pad = 28;
  const bannerH = 64;
  const gap = 18;
  const money = tableBlock(pad, pad + bannerH + gap, moneyCols, moneyRows);
  const pieceY = pad + bannerH + gap + money.height + gap;
  const piece = tableBlock(pad, pieceY, pieceCols, [head1, head2, ...pieceBody, pieceTotal]);

  // Merge category headers visually: draw spanning labels over first header row
  const mergeLabels: string[] = [];
  let mx = pad + branchW;
  sheet.categories.forEach((category) => {
    const w = sideW * 2;
    mergeLabels.push(
      `<rect x="${mx}" y="${pieceY}" width="${w}" height="34" fill="${C.head}" stroke="${C.line}" stroke-width="1"/>`,
      `<text x="${mx + w / 2}" y="${pieceY + 22}" text-anchor="middle" font-family="${FONT_FAMILY}, DejaVu Sans, sans-serif" font-size="13" font-weight="700" fill="${C.ink}">${esc(category)}</text>`
    );
    mx += w;
  });

  const contentW = Math.max(money.width, piece.width);
  const width = Math.max(contentW + pad * 2, 720);
  const height = pieceY + piece.height + pad;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    fontFaceCss(),
    `<rect width="${width}" height="${height}" fill="${C.page}"/>`,
    `<rect x="12" y="12" width="${width - 24}" height="${height - 24}" rx="16" fill="${C.card}"/>`,
    banner(pad, pad, contentW, bannerH, formatReportDate(iso), "Savdo hisoboti"),
    money.svg,
    piece.svg,
    ...mergeLabels,
    `</svg>`
  ].join("");
}

async function svgToPng(svg: string): Promise<Buffer> {
  return sharp(Buffer.from(svg), { density: 160 }).png({ compressionLevel: 8 }).toBuffer();
}

export async function buildKassaPng(iso: string, sheet: KassaSheet): Promise<Buffer> {
  return svgToPng(buildKassaSvg(iso, sheet));
}

export async function buildSalesPng(iso: string, sheet: SalesSheet): Promise<Buffer> {
  return svgToPng(buildSalesSvg(iso, sheet));
}
