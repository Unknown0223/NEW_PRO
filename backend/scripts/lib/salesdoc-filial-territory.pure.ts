export type FilialKey = "andijon" | "namangan" | "qoqon";

const ANDIJON = [
  "ANDIJON VILOYATI",
  "ANDIJON TUMANI",
  "ASAKA",
  "BALIQCHI",
  "BOZ",
  "BULOQBOSHI",
  "IZBOSGAN",
  "JAHON BOZORI",
  "JALAQUDUQ",
  "MARXAMAD",
  "OLTINKOL",
  "PAXTAOBOD",
  "QOGONTEPA",
  "SHAXRIXON",
  "ULUGNOR",
  "XONABOD",
  "XO`JABOD"
] as const;

const NAMANGAN = [
  "NAMANGAN VILOYATI",
  "NAMANGAN SHAHAR",
  "CHORTOQ",
  "CHUST",
  "KOSONSOY",
  "MINGBULOQ",
  "NORIN",
  "POP",
  "TORAQORGON",
  "TOSHBULOQ",
  "UCHQORG`ON",
  "UYCHI",
  "YANGIQORGON"
] as const;

const QOQON = [
  "QOQON SHAXAR",
  "BESHARIK",
  "BOGDOD",
  "BUVAYDA",
  "DANGARA",
  "FARGONA SHAHAR",
  "FARGONA VILOYATI",
  "FARGONABOZOR",
  "KIRGILI",
  "KOSHTEPA",
  "KUVASOY",
  "MARGILON",
  "MUQUMIY",
  "OLTIARIK",
  "QUVA",
  "RISHTON",
  "TOSHLOK",
  "UCHKUPRIK",
  "VODIL",
  "YANGIQURGON",
  "YAYPAN",
  "YOZYOVON"
] as const;

const OWN: Record<FilialKey, readonly string[]> = {
  andijon: ANDIJON,
  namangan: NAMANGAN,
  qoqon: QOQON
};

function fold(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/[`'’‘]/g, "")
    .replace(/\s+/g, " ");
}

const CANONICAL = new Map<string, string>();
for (const names of Object.values(OWN)) {
  for (const name of names) CANONICAL.set(fold(name), name);
}

const OWNER = new Map<string, FilialKey>();
for (const [filial, names] of Object.entries(OWN) as Array<[FilialKey, readonly string[]]>) {
  for (const name of names) OWNER.set(fold(name), filial);
}

export function filialKeyFromOblast(oblast: string | null | undefined): FilialKey | null {
  const key = fold(oblast ?? "");
  if (key.includes("NAMANGAN")) return "namangan";
  if (key.includes("ANDIJON") || key.includes("АНДИЖ")) return "andijon";
  if (key.includes("QOQON") || key.includes("QO'QON") || key.includes("KOKAND")) return "qoqon";
  return null;
}

/**
 * O‘z filiali tumani kanonik yozuvda qoladi.
 * Boshqa filial tumani tushadi. Noma’lum nom o‘zgarishsiz qoladi.
 */
export function boundFilialTerritory(filial: FilialKey, raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  const key = fold(trimmed);
  if (!key || key === "ГОРОД") return null;
  const owner = OWNER.get(key);
  if (owner == null) return trimmed.slice(0, 120);
  if (owner !== filial) return null;
  return CANONICAL.get(key) ?? null;
}
