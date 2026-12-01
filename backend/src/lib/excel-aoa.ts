import * as XLSX from "xlsx";
import { coerceExcelAoa } from "./excel-cell-value.pure";

/** SheetJS AOA → worksheet; pul stringlari number sifatida yoziladi. */
export function sheetFromAoa(
  aoa: (string | number | boolean | null | undefined)[][]
): XLSX.WorkSheet {
  return XLSX.utils.aoa_to_sheet(coerceExcelAoa(aoa));
}
