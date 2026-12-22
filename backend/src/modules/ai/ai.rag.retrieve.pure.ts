/** Phase 10 — lokal FAQ qidiruv (TF-IDF + hashing vektori). Tashqi model yo‘q. */
import { intentTokens, l2Normalize } from "./ai.intent.features";
import { FAQ_CHUNKS, type FaqChunk } from "./ai.rag.corpus";
import { normalizeText } from "./ai.text";

export const RAG_VECTOR_DIM = 256;
export const RAG_MIN_SCORE = 0.12;

export type FaqHit = {
  chunk: FaqChunk;
  score: number;
};

const STOP = new Set([
  "qanday",
  "qilib",
  "qanaqa",
  "nima",
  "uchun",
  "kerak",
  "bormi",
  "qayerdan",
  "qayerda",
  "bilan",
  "yoki",
  "ham",
  "shu",
  "bu",
  "va",
  "mi",
  "chi",
  "the",
  "how",
  "what",
  "does",
  "ishlaydi",
  "ishlayman",
  "qilaman",
  "qilish",
  "yordamchi",
  "yordamchini",
  "yordamchida",
  "assistant"
]);

function stemUz(word: string): string {
  return word.replace(/(ning|lari|lar|dagi|dan|ga|ni|da|ni)$/u, "");
}

function tokensOf(text: string): string[] {
  const words = intentTokens(text)
    .filter((token) => token.startsWith("w:"))
    .map((token) => token.slice(2))
    .filter((word) => word.length >= 3 && !STOP.has(word));
  const out: string[] = [];
  for (const word of words) {
    out.push(word);
    const stem = stemUz(word);
    if (stem.length >= 3 && stem !== word && !STOP.has(stem)) out.push(stem);
  }
  return out;
}

function chunkText(chunk: FaqChunk): string {
  return `${chunk.title} ${chunk.body} ${chunk.hints.join(" ")}`;
}

type LocalIndex = {
  chunks: FaqChunk[];
  idf: Map<string, number>;
  vectors: Array<Map<string, number>>;
};

let cached: LocalIndex | null = null;

function buildIndex(chunks: FaqChunk[]): LocalIndex {
  const docs = chunks.map((chunk) => tokensOf(chunkText(chunk)));
  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const word of new Set(doc)) df.set(word, (df.get(word) ?? 0) + 1);
  }
  const n = docs.length || 1;
  const idf = new Map<string, number>();
  for (const [word, count] of df) idf.set(word, Math.log((n + 1) / (count + 1)) + 1);
  const vectors = docs.map((doc) => tfidfMap(doc, idf));
  return { chunks, idf, vectors };
}

function tfidfMap(words: string[], idf: Map<string, number>): Map<string, number> {
  const tf = new Map<string, number>();
  for (const word of words) tf.set(word, (tf.get(word) ?? 0) + 1);
  const vec = new Map<string, number>();
  for (const [word, count] of tf) {
    const weight = (1 + Math.log(count)) * (idf.get(word) ?? 0);
    if (weight > 0) vec.set(word, weight);
  }
  let sum = 0;
  for (const value of vec.values()) sum += value * value;
  const norm = Math.sqrt(sum) || 1;
  for (const [word, value] of vec) vec.set(word, value / norm);
  return vec;
}

function cosineSparse(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const [key, value] of small) dot += value * (large.get(key) ?? 0);
  return dot;
}

function hintBoost(question: string, chunk: FaqChunk): number {
  const q = normalizeText(question);
  let hits = 0;
  for (const hint of chunk.hints) {
    if (hint && q.includes(normalizeText(hint))) hits += 1;
  }
  return hits === 0 ? 0 : Math.min(0.35, hits * 0.12);
}

function indexOf(chunks: FaqChunk[]): LocalIndex {
  if (chunks === FAQ_CHUNKS && cached) return cached;
  const built = buildIndex(chunks);
  if (chunks === FAQ_CHUNKS) cached = built;
  return built;
}

/** Savol → eng yaqin FAQ. Past ballda null. */
export function retrieveFaqLocal(question: string, chunks: FaqChunk[] = FAQ_CHUNKS): FaqHit | null {
  const q = (question ?? "").trim();
  if (!q || !chunks.length) return null;
  const index = indexOf(chunks);
  const qVec = tfidfMap(tokensOf(q), index.idf);
  let best: FaqHit | null = null;
  for (let i = 0; i < index.chunks.length; i++) {
    const chunk = index.chunks[i]!;
    const score = cosineSparse(qVec, index.vectors[i]!) + hintBoost(q, chunk);
    if (!best || score > best.score) best = { chunk, score };
  }
  if (!best || best.score < RAG_MIN_SCORE) return null;
  return best;
}

function hash32(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** pgvector uchun barqaror 256 o‘lchamli hashing vektori. */
export function hashEmbed(text: string, dim = RAG_VECTOR_DIM): number[] {
  const values = new Array<number>(dim).fill(0);
  for (const word of tokensOf(text)) {
    const h = hash32(word);
    const i = h % dim;
    const sign = h & 1 ? 1 : -1;
    values[i] = (values[i] ?? 0) + sign;
  }
  return l2Normalize(values);
}

export function cosineDense(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < n; i++) dot += (a[i] ?? 0) * (b[i] ?? 0);
  return dot;
}
