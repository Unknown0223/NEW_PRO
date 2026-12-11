/**
 * SalesDoc diler → SA «Область» (clients.region).
 * SD `region` ustuni (Коканд/Ташкент) filial filtri emas — territory `district` ga yoziladi.
 */
export const SALESDOC_DEALER_REGION: Readonly<Record<string, string>> = {
  "1": "ANDIJON VILOYATI",
  "2": "NAMANGAN VILOYATI",
  "5": "QOQON SHAXAR",
  "6": "FARGONA VILOYATI",
  "7": "XORAZM VILOYATI",
  "8": "QORAQALPOQISTON",
  "9": "SAMARQAND VILOYATI",
  "10": "BUXORO VILOYATI",
  "11": "NAVOIY VILOYATI"
};

const BRANCH_NAME_REGION: Readonly<Record<string, string>> = {
  andijon: "ANDIJON VILOYATI",
  namangan: "NAMANGAN VILOYATI",
  qoqon: "QOQON SHAXAR",
  "farg'ona": "FARGONA VILOYATI",
  fargona: "FARGONA VILOYATI",
  xorazm: "XORAZM VILOYATI",
  nukus: "QORAQALPOQISTON",
  samarqand: "SAMARQAND VILOYATI",
  buxoro: "BUXORO VILOYATI",
  navoiy: "NAVOIY VILOYATI"
};

/** Marked/branch import: clients.region uchun kanonik filial nomi. */
export function salesDocCanonicalClientRegion(
  dealerId: string | null | undefined,
  branchName: string | null | undefined
): string {
  const id = (dealerId ?? "").trim();
  if (id && SALESDOC_DEALER_REGION[id]) return SALESDOC_DEALER_REGION[id];
  const key = (branchName ?? "").trim().toLowerCase();
  if (key && BRANCH_NAME_REGION[key]) return BRANCH_NAME_REGION[key];
  const fallback = (branchName ?? "").trim();
  return fallback || "QOQON SHAXAR";
}
