import JSZip from "jszip";

const SHEET_PR_ORDER = ["tabColor", "outlinePr", "pageSetUpPr"] as const;

/** Excel `sheetPr` bolalari tartibi: tabColor, outlinePr, pageSetUpPr. ExcelJS teskarisini yozadi. */
export function repairResSheetPrXml(xml: string): string {
  return xml.replace(/<sheetPr>([\s\S]*?)<\/sheetPr>/g, (_full, inner: string) => {
    const parts = [...inner.matchAll(/<(tabColor|outlinePr|pageSetUpPr)\b[^/]*\/>/g)].map((m) => m[0]);
    parts.sort(
      (a, b) =>
        SHEET_PR_ORDER.findIndex((name) => a.startsWith(`<${name}`)) -
        SHEET_PR_ORDER.findIndex((name) => b.startsWith(`<${name}`))
    );
    return `<sheetPr>${parts.join("")}</sheetPr>`;
  });
}

export async function repairResWorkbookBuffer(raw: Buffer): Promise<Buffer> {
  const zip = await JSZip.loadAsync(raw);
  const sheets = Object.keys(zip.files).filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  await Promise.all(
    sheets.map(async (name) => {
      const xml = await zip.file(name)!.async("string");
      zip.file(name, repairResSheetPrXml(xml));
    })
  );
  const out = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return Buffer.from(out);
}
