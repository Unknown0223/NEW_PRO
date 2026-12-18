/**
 * tinyasr on-device ASR engine (WebAssembly, streaming).
 *
 * Yagona singleton worker: model birinchi so'rovda yuklanadi (34 MB),
 * keyin brauzer keshida (IndexedDB) qoladi. Audio qurilmadan chiqmaydi.
 *
 * Litsenziya: tinyasr GPL-3.0-or-later. Model: uz.tzf (kotib.ai bilan).
 */
import { WORKER_SRC, THREADS_SRC, HELPER_SRC } from "./asr-worker-src";

/** Model manbasi: lokal public/asr/models bo'lmasa — GitHub reposidan. */
const MODEL_BASES = ["/asr/models/", "https://raw.githubusercontent.com/dkaraush/tinyasr/main/models/"];
const MODEL_FILE = "uz.tzf.gz";
const WASM_BASE = "/asr/";
const IDB_NAME = "salec-asr";
const IDB_STORE = "models";

export type AsrWord = { text: string; start: number; join?: boolean };

export type AsrEvents = {
  /** Ochiq (interim) jumla — real vaqtda ko'rsatish uchun. */
  partial: (words: AsrWord[]) => void;
  /** Yakuniy qatordan so'zlar qatlandi (commit). */
  commit: (words: AsrWord[]) => void;
  /** Avtomatik til aniqlandi. */
  language?: (lang: string) => void;
  /** Xatolik. */
  error?: (message: string) => void;
};

type WorkerEvent =
  | { type: "ready"; threads: number }
  | { type: "loaded"; file: string; ms: number }
  | { type: "error"; text: string }
  | { type: "events"; ev: Array<Record<string, unknown>> }
  | { type: "progress"; done: number };

function idbGet(file: string): Promise<ArrayBuffer | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => {
        const tx = req.result.transaction(IDB_STORE, "readonly");
        const g = tx.objectStore(IDB_STORE).get(file);
        g.onsuccess = () => resolve((g.result as ArrayBuffer | undefined) ?? null);
        g.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbPut(file: string, buf: ArrayBuffer): Promise<void> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => {
        const tx = req.result.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(buf, file);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function fetchGz(name: string): Promise<ArrayBuffer> {
  let lastErr: Error | null = null;
  for (const base of MODEL_BASES) {
    try {
      const res = await fetch(base + name);
      if (res.ok) return await res.arrayBuffer();
      lastErr = new Error(`${base}${name}: ${res.status}`);
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastErr ?? new Error("Model yuklab bo'lmadi");
}

async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

export class AsrEngine {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private modelFile: string | null = null;
  private modelPromise: Promise<void> | null = null;
  private events: AsrEvents | null = null;
  private committed: AsrWord[] = [];

  /** Worker'ni bir marta ishga tushirish. */
  boot(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = (async () => {
      const wasm = await this.pickWasm("tinyasr");
      const vad = await gunzip(await fetchGz("silero_vad.onnx.gz").catch(() => fetchGz("silero_vad.onnx")));
      const src = URL.createObjectURL(
        new Blob([THREADS_SRC, WORKER_SRC], { type: "text/javascript" })
      );
      this.worker = new Worker(src);
      URL.revokeObjectURL(src);
      this.worker.onmessage = (ev: MessageEvent<WorkerEvent>) => this.onWorker(ev.data);
      this.worker.postMessage({ type: "init", wasm, vad, para: null, mt: null, threads: 1, helper: HELPER_SRC }, [wasm, vad]);
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("ASR ishga tushmadi (timeout)")), 20_000);
        const prev = this.worker!.onmessage;
        this.worker!.onmessage = (ev: MessageEvent<WorkerEvent>) => {
          prev?.call(this.worker!, ev);
          if (ev.data.type === "ready") {
            clearTimeout(t);
            resolve();
          } else if (ev.data.type === "error") {
            clearTimeout(t);
            reject(new Error(ev.data.text));
          }
        };
      });
    })();
    return this.readyPromise;
  }

  private async pickWasm(name: string): Promise<ArrayBuffer> {
    try {
      const res = await fetch(`${WASM_BASE}${name}-relaxed.wasm`);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (WebAssembly.validate(buf)) return buf;
      }
    } catch {
      /* relaxed SIMD yo'q — oddiy wasm bilan davom */
    }
    const res = await fetch(`${WASM_BASE}${name}.wasm`);
    if (!res.ok) throw new Error(`wasm ${res.status}`);
    return res.arrayBuffer();
  }

  /** Modelni yuklash (keshdan yoki tarmoqdan) va worker'ga berish. */
  async ensureModel(file = MODEL_FILE): Promise<void> {
    if (this.modelFile === file) return;
    if (this.modelPromise) return this.modelPromise;
    this.modelPromise = (async () => {
      await this.boot();
      let gz = await idbGet(file);
      if (!gz) {
        gz = await fetchGz(file);
        void idbPut(file, gz);
      }
      const buf = await gunzip(gz);
      const done = new Promise<void>((resolve) => {
        const prev = this.worker!.onmessage;
        this.worker!.onmessage = (ev: MessageEvent<WorkerEvent>) => {
          prev?.call(this.worker!, ev);
          if (ev.data.type === "loaded" && ev.data.file === file) resolve();
          else if (ev.data.type === "error") resolve(); // xato → keyingi urinishda qayta
        };
      });
      this.worker!.postMessage({ type: "model", file, buf }, [buf]);
      await done;
      this.modelFile = file;
    })().finally(() => {
      this.modelPromise = null;
    });
    return this.modelPromise;
  }

  /** Session boshlash: til kodlari (masalan "uz-Latn"), event qabul qiluvchi. */
  async start(langs: string, events: AsrEvents): Promise<void> {
    await this.ensureModel();
    this.events = events;
    this.committed = [];
    const startLang = langs.split(",")[0] ?? "uz-Latn";
    this.worker!.postMessage({ type: "start", file: MODEL_FILE, langs, start: startLang });
  }

  /** 16 kHz Float32 audio bo'laklarini yuborish. */
  pushAudio(chunk: Float32Array): void {
    this.worker?.postMessage({ type: "audio", x: chunk }, [chunk.buffer]);
  }

  /** Sessionni tugatish — commit eventlari shu yerda keladi. */
  stop(): void {
    this.worker?.postMessage({ type: "stop" });
    this.events = null;
  }

  /** Ovozni bekor qilish (masalan, yangi session). */
  reset(): void {
    this.worker?.postMessage({ type: "stop" });
  }

  private onWorker(m: WorkerEvent): void {
    if (m.type === "events") {
      for (const e of m.ev as Array<Record<string, unknown>>) {
        if (e.type === "commit") {
          const words = (e.words as AsrWord[]) ?? [];
          this.committed.push(...words);
          this.events?.commit(words);
        } else if (e.type === "partial") {
          this.events?.partial(((e.open as AsrWord[]) ?? []).concat((e.tail as AsrWord[]) ?? []));
        } else if (e.type === "language") {
          this.events?.language?.(String(e.lang));
        }
      }
    } else if (m.type === "error") {
      this.events?.error?.(m.text);
    }
  }
}

/** Yagona engine (butun ilova bo'ylab bitta worker). */
export const asrEngine = new AsrEngine();

/** Gap tugaganda yig'ilgan matn (worker commit'lari). */
export function wordsToText(words: AsrWord[]): string {
  let out = "";
  for (const w of words) {
    if (w.text === "\n" || w.text === "\n\n") out += w.text;
    else out += (out && !w.join ? " " : "") + w.text;
  }
  return out.trim();
}
