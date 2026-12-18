/**
 * ASR sozlamalari: modellar, til, avto-o'qish, uy so'zi (wake word).
 * Hammasi localStorage'da (foydalanuvchi qurilmasida).
 */

export type AsrModelDef = {
  file: string;
  /** Qaysi til kodlari shu modelda. */
  langs: string;
  label: string;
  /** Taxminiy hajm (MB) — progress ko'rsatish uchun. */
  mb: number;
};

/** Qo'llab-quvvatlanadigan modellar (birinchi — default). */
export const ASR_MODELS: AsrModelDef[] = [
  { file: "uz.tzf.gz", langs: "uz-Latn,uz-Cyrl,ru,en", label: "O‘zbekcha", mb: 34.2 },
  { file: "en-ru-uk.tzf.gz", langs: "en,ru,uk", label: "English / Русский", mb: 33.4 }
];

export const modelByFile = (file: string): AsrModelDef =>
  ASR_MODELS.find((m) => m.file === file) ?? ASR_MODELS[0]!;

const KEY_LANG = "salec-asr.lang";
const KEY_MODEL = "salec-asr.model";
const KEY_AUTOREAD = "salec-asr.autoread";
const KEY_WAKE = "salec-asr.wake";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
}

/** Til guruhi: "uz" | "en" (model tanlaydi). */
export function getAsrLangGroup(): string {
  return read(KEY_LANG) ?? "uz";
}

export function setAsrLangGroup(group: string): void {
  write(KEY_LANG, group);
}

/** Tanlangan model fayli (til guruhiga qarab default). */
export function getAsrModelFile(): string {
  const stored = read(KEY_MODEL);
  if (stored && ASR_MODELS.some((m) => m.file === stored)) return stored;
  return getAsrLangGroup() === "en" ? ASR_MODELS[1]!.file : ASR_MODELS[0]!.file;
}

export function setAsrModelFile(file: string): void {
  write(KEY_MODEL, file);
  // Til guruhi modelga moslasadi
  setAsrLangGroup(file === ASR_MODELS[1]!.file ? "en" : "uz");
}

/** AI javobni avtomatik ovozda o'qish. */
export function getAutoRead(): boolean {
  return read(KEY_AUTOREAD) === "1";
}

export function setAutoRead(on: boolean): void {
  write(KEY_AUTOREAD, on ? "1" : "0");
}

/** Uy so'zi: «Salec» eshitsa → buyruq rejimi (default yoqilgan). */
export function getWakeWordEnabled(): boolean {
  return read(KEY_WAKE) !== "0";
}

export function setWakeWordEnabled(on: boolean): void {
  write(KEY_WAKE, on ? "1" : "0");
}

/** Til guruhi uchun session tillari. */
export function langsForGroup(group: string): string {
  return group === "en" ? "en,ru,uk" : "uz-Latn,uz-Cyrl,ru,en";
}
