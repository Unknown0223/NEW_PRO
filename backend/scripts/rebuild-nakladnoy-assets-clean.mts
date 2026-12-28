/**
 * SalesDoc andozalarini Excel ochadigan «toza» workbookga qayta yozish.
 * npx tsx scripts/rebuild-nakladnoy-assets-clean.mts --write
 */
import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import JSZip from "jszip";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../assets/nakladnoy");
const write = process.argv.includes("--write");
const EXCELJS_BAD_DPI = "4294967295";

async function patchZip(buf: Buffer): Promise<Buffer> {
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
    await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } })
  );
}

async function rebuildClean(srcPath: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(fs.readFileSync(srcPath) as never);
  const out = new ExcelJS.Workbook();
  out.creator = "SALESDOC";
  for (const srcWs of wb.worksheets) {
    const dest = out.addWorksheet((srcWs.name || "Лист").slice(0, 31));
    (srcWs.columns ?? []).forEach((col, idx) => {
      if (!col) return;
      const d = dest.getColumn(idx + 1);
      if (col.width != null) d.width = col.width;
      if (col.hidden != null) d.hidden = col.hidden;
    });
    srcWs.eachRow({ includeEmpty: true }, (row, rn) => {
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
    const merges = (srcWs.model as { merges?: string[] } | undefined)?.merges ?? [];
    for (const m of merges) {
      try {
        dest.mergeCells(m);
      } catch {
        /* skip */
      }
    }
    if (srcWs.pageSetup) {
      const ps = { ...srcWs.pageSetup } as ExcelJS.PageSetup & {
        horizontalDpi?: number;
        verticalDpi?: number;
      };
      Reflect.deleteProperty(ps, "horizontalDpi");
      Reflect.deleteProperty(ps, "verticalDpi");
      dest.pageSetup = ps;
    }
  }
  const raw = Buffer.from(
    await out.xlsx.writeBuffer({ useStyles: true, useSharedStrings: true })
  );
  return patchZip(raw);
}

const dirs = ["warehouse", "loading", "consignment"];
let n = 0;
for (const dir of dirs) {
  const folder = path.join(root, dir);
  for (const name of fs.readdirSync(folder).filter((f) => f.endsWith(".xlsx"))) {
    const src = path.join(folder, name);
    let buf: Buffer;
    let mode = "rebuild";
    try {
      buf = await rebuildClean(src);
    } catch (e) {
      mode = "zip-only";
      buf = await patchZip(fs.readFileSync(src));
      const detail = e instanceof Error ? e.message : String(e);
      console.warn(`FALLBACK ${dir}/${name}: ${detail}`);
    }
    console.log(`${write ? "WRITE" : "DRY"} ${mode} ${dir}/${name} ${buf.length}b`);
    if (write) fs.writeFileSync(src, buf);
    n++;
  }
}
console.log(`done ${n} files write=${write}`);
