/**
 * 701 / 519 andozalarini Excel ochadigan holatga keltirish.
 * npx tsx scripts/rebuild-701-519-from-salesdoc.mts --write
 */
import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import JSZip from "jszip";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../assets/nakladnoy");
const tmp = path.resolve(__dirname, "../../.tmp/sd-templates");
const write = process.argv.includes("--write");
const EXCELJS_BAD_DPI = "4294967295";

async function patchWarehouseXlsxBuffer(buf: Buffer): Promise<Buffer> {
  const zip = await JSZip.loadAsync(buf);
  let changed = false;
  for (const [p, entry] of Object.entries(zip.files)) {
    if (entry.dir || !/^xl\/worksheets\/sheet\d+\.xml$/.test(p)) continue;
    let xml = await entry.async("string");
    const before = xml;
    xml = xml.replace(new RegExp(`\\s*horizontalDpi="${EXCELJS_BAD_DPI}"`, "g"), "");
    xml = xml.replace(new RegExp(`\\s*verticalDpi="${EXCELJS_BAD_DPI}"`, "g"), "");
    xml = xml.replace(/<outlinePr\b[^/]*\/>/g, "");
    xml = xml.replace(/<outlinePr\b[^>]*>[\s\S]*?<\/outlinePr>/g, "");
    if (xml !== before) {
      zip.file(p, xml);
      changed = true;
    }
  }
  if (!changed) return buf;
  return Buffer.from(
    await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 }
    })
  );
}

async function cellCopySheet(
  src: ExcelJS.Worksheet,
  dest: ExcelJS.Worksheet
): Promise<void> {
  (src.columns ?? []).forEach((col, idx) => {
    if (!col) return;
    const d = dest.getColumn(idx + 1);
    if (col.width != null) d.width = col.width;
    if (col.hidden != null) d.hidden = col.hidden;
  });
  src.eachRow({ includeEmpty: true }, (row, rn) => {
    const dr = dest.getRow(rn);
    if (row.height != null) dr.height = row.height;
    if (row.hidden) dr.hidden = true;
    row.eachCell({ includeEmpty: true }, (cell, cn) => {
      const dc = dr.getCell(cn);
      dc.value = cell.value;
      if (cell.style) dc.style = { ...cell.style };
    });
    dr.commit();
  });
  const merges = (src.model as { merges?: string[] } | undefined)?.merges ?? [];
  const seen = new Set<string>();
  for (const m of merges) {
    if (seen.has(m)) continue;
    seen.add(m);
    try {
      dest.mergeCells(m);
    } catch {
      /* skip conflicting */
    }
  }
  if (src.pageSetup) {
    const ps = { ...src.pageSetup } as ExcelJS.PageSetup & {
      horizontalDpi?: number;
      verticalDpi?: number;
    };
    Reflect.deleteProperty(ps, "horizontalDpi");
    Reflect.deleteProperty(ps, "verticalDpi");
    dest.pageSetup = ps;
  }
}

async function writePatched(wb: ExcelJS.Workbook): Promise<Buffer> {
  const raw = Buffer.from(
    await wb.xlsx.writeBuffer({ useStyles: true, useSharedStrings: true })
  );
  return patchWarehouseXlsxBuffer(raw);
}

async function rebuild519(): Promise<Buffer> {
  const srcPath = path.join(tmp, "519-from-sd.xlsx");
  const wbSrc = new ExcelJS.Workbook();
  await wbSrc.xlsx.load(fs.readFileSync(srcPath) as never);
  const src =
    wbSrc.worksheets.find((w) => /5\.1\.9|Загруз/i.test(w.name)) ??
    wbSrc.worksheets[wbSrc.worksheets.length - 1]!;
  const out = new ExcelJS.Workbook();
  out.creator = "SALESDOC";
  const dest = out.addWorksheet((src.name || "Загруз 5.1.9").slice(0, 31));
  await cellCopySheet(src, dest);
  return writePatched(out);
}

async function rebuild701FromAsset(): Promise<Buffer> {
  const srcPath = path.join(root, "warehouse", "701-wh-7.0.1.xlsx");
  const wbSrc = new ExcelJS.Workbook();
  await wbSrc.xlsx.load(fs.readFileSync(srcPath) as never);
  const src = wbSrc.worksheets[0]!;
  const out = new ExcelJS.Workbook();
  out.creator = "SALESDOC";
  const dest = out.addWorksheet((src.name || "701 Загруз 7.0.1").slice(0, 31));
  await cellCopySheet(src, dest);
  // Drop empty trailing worksheet clones if any — single sheet only
  return writePatched(out);
}

async function rebuild701Skeleton(): Promise<Buffer> {
  const out = new ExcelJS.Workbook();
  out.creator = "SALESDOC";
  const ws = out.addWorksheet("701 Загруз зав.склада 7.0.1");
  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 28;
  ws.getColumn(3).width = 8;
  ws.getColumn(4).width = 10;
  ws.getColumn(5).width = 12;
  ws.getColumn(6).width = 12;
  ws.getColumn(7).width = 12;
  ws.getColumn(8).width = 10;
  ws.getColumn(9).width = 8;
  ws.getColumn(10).width = 14;
  ws.getColumn(11).width = 10;

  // fill-per-expeditor-701: header "ЭКСПЕДИТОР" at col B, name at col F, date at headerRow-1 col G
  // then product rows until "ИТОГО"
  const blockH = 18;
  for (let b = 0; b < 4; b++) {
    const headerRow = 2 + b * blockH;
    ws.getCell(headerRow - 1, 7).value = "";
    ws.getCell(headerRow, 2).value = "ЭКСПЕДИТОР";
    ws.getCell(headerRow, 6).value = "";
    const cols = [
      "№",
      "Наименование",
      "Ед.изм",
      "Кол-во",
      "Цена за ед.",
      "Сумма",
      "Кол-во возвр",
      "Сумма",
      "№",
      "КОНСИГНАЦИЯ",
      "Сумма"
    ];
    cols.forEach((t, i) => {
      ws.getCell(headerRow + 1, i + 1).value = t;
    });
    for (let r = 0; r < 12; r++) {
      ws.getCell(headerRow + 2 + r, 3).value = "шт.";
    }
    ws.getCell(headerRow + 2 + 12, 2).value = "ИТОГО";
  }
  return writePatched(out);
}

const out519 = await rebuild519();
fs.writeFileSync(path.join(tmp, "519-rebuilt.xlsx"), out519);
console.log("519-rebuilt", out519.length);

let out701: Buffer;
try {
  out701 = await rebuild701FromAsset();
  console.log("701-from-asset", out701.length);
} catch (e) {
  console.warn("701-from-asset failed", e);
  out701 = await rebuild701Skeleton();
  console.log("701-skeleton", out701.length);
}
fs.writeFileSync(path.join(tmp, "701-rebuilt.xlsx"), out701);

const skeleton = await rebuild701Skeleton();
fs.writeFileSync(path.join(tmp, "701-skeleton.xlsx"), skeleton);
console.log("701-skeleton", skeleton.length);

if (write) {
  fs.writeFileSync(path.join(root, "loading", "519-zagruz-5.1.9.xlsx"), out519);
  // Asset-derived 701 Excelda ochilmaydi; skeleton markerlari fill-per-expeditor-701 uchun.
  fs.writeFileSync(path.join(root, "warehouse", "701-wh-7.0.1.xlsx"), skeleton);
  console.log("WROTE assets 519 + 701-skeleton");
} else {
  console.log("dry-run only; pass --write to replace assets");
}
