import fs from "node:fs";
import path from "node:path";

export type ExcelSyncBranch = "andijon" | "namangan" | "qoqon";

export type ExcelSyncBranchCfg = {
  folder: string;
  label: string;
  warehouseCode: string;
  orderPrefix: string;
  alignPrefix: string;
  noteTag: string;
  defaultXlsx: string;
};

export const EXCEL_SYNC_BRANCHES: Record<
  ExcelSyncBranch,
  ExcelSyncBranchCfg
> = {
  andijon: {
    folder: "andijon",
    label: "Andijon",
    warehouseCode: "001",
    orderPrefix: "",
    alignPrefix: "sd-excel-align",
    noteTag: "sd-excel-full",
    defaultXlsx:
      "C:/Users/UNKNOWN_007/Downloads/balansy-klientov-2026-12-02-2146.xlsx"
  },
  namangan: {
    folder: "namangan",
    label: "Namangan",
    warehouseCode: "f2-WH",
    orderPrefix: "f2-",
    alignPrefix: "sd-namangan-excel-align",
    noteTag: "sd-namangan-excel-full",
    defaultXlsx:
      "C:/Users/UNKNOWN/Downloads/Балансы клиентов ( Нет срока ) - 04.12.2026 15_02_14.xlsx"
  },
  qoqon: {
    folder: "qoqon",
    label: "Qoqon",
    warehouseCode: "f5-WH",
    orderPrefix: "qq_",
    alignPrefix: "sd-qoqon-excel-align",
    noteTag: "sd-qoqon-excel-full",
    defaultXlsx:
      "C:/Users/UNKNOWN/Downloads/Балансы клиентов ( Нет срока ) - 09.12.2026 09_56_59.xlsx"
  }
};

export function parseExcelSyncBranchArg(
  argv: string[],
  fallback: ExcelSyncBranch = "andijon"
): ExcelSyncBranch {
  const i = argv.indexOf("--branch");
  const raw = (i >= 0 ? argv[i + 1] : fallback)?.trim().toLowerCase() || fallback;
  if (raw === "andijon" || raw === "namangan" || raw === "qoqon") return raw;
  throw new Error(`--branch andijon|namangan|qoqon kerak (got ${raw})`);
}

export function resolveSalesDocPullRoot(folder: string): string {
  const env = process.env.SALESDOC_PULL_ROOT?.trim();
  if (env && fs.existsSync(path.join(env, folder, "02-tovar", "products.json"))) {
    return path.join(env, folder);
  }
  if (
    env &&
    fs.existsSync(path.join(env, "02-tovar", "products.json")) &&
    folder === "andijon"
  ) {
    return env;
  }
  const direct = path.join("D:/salesdoc-pull", folder);
  if (fs.existsSync(path.join(direct, "02-tovar", "products.json"))) return direct;
  throw new Error(`pull root topilmadi: ${folder}`);
}
