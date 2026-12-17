/**
 * AI Assistant — lokal intent modeli (onnx emas, JSON softmax regression).
 *
 * Model `ai-service/train_intent.py` orqali o‘qitiladi va
 * `model/intent-model.json` faylida saqlanadi. Featurization Python bilan
 * BITTA-XIL (normalize → word 1-2 + char 3-5 n-gram → TF-IDF → L2).
 *
 * Model yo‘q / o‘chirilgan → `null` → rules fallback.
 *
 * env:
 *   AI_MODEL_ENABLED=0  — modelni o‘chirish (faqat rules)
 *   AI_MODEL_PATH       — model faylining yo‘li (default: shu modul yonida)
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizeText } from "./ai.text";

export type IntentPrediction = { intent: string; confidence: number };

type IntentModel = {
  version: number;
  classes: string[];
  vocab: string[];
  idf: number[];
  weightScale: number;
  weights: number[][];
  bias: number[];
  threshold: number;
};

let cached: IntentModel | null | undefined;
let vocabIndex: Map<string, number> | undefined;

function envEnabled(): boolean {
  const raw = (process.env.AI_MODEL_ENABLED ?? "").trim().toLowerCase();
  return !["0", "false", "off", "no"].includes(raw);
}

function modelPath(): string {
  if (process.env.ASSISTANT_MODEL_PATH) return resolve(process.env.ASSISTANT_MODEL_PATH);
  // CommonJS (ishlab chiqarish) — module-relative default
  if (typeof __dirname === "string") return resolve(__dirname, "model", "intent-model.json");
  // ESM / vitest fallback
  return resolve(process.cwd(), "src/modules/ai/model/intent-model.json");
}

/** Modelni bir marta yuklab cache qiladi. Muvaffaqiyatsiz → null. */
export function loadIntentModel(): IntentModel | null {
  if (cached !== undefined) return cached;
  if (!envEnabled()) {
    cached = null;
    return null;
  }
  try {
    const raw = readFileSync(modelPath(), "utf8");
    const parsed = JSON.parse(raw) as IntentModel;
    if (!parsed.classes?.length || !parsed.vocab?.length || !parsed.weights?.length) {
      cached = null;
      return null;
    }
    cached = parsed;
    vocabIndex = new Map(parsed.vocab.map((w, i) => [w, i]));
  } catch {
    cached = null;
  }
  return cached;
}

/** Testlar uchun keshni tozalash (yangi model bilan qayta yuklash). */
export function resetIntentModelCache(): void {
  cached = undefined;
  vocabIndex = undefined;
}

// ─── Featurization — ai-service/train_intent.py bilan bir xil ───

function wordNgrams(tokens: string[]): string[] {
  const feats: string[] = [];
  for (let n = 1; n <= 2; n += 1) {
    for (let i = 0; i + n <= tokens.length; i += 1) {
      feats.push(`w:${tokens.slice(i, i + n).join(" ")}`);
    }
  }
  return feats;
}

function charNgrams(q: string): string[] {
  const feats: string[] = [];
  const padded = ` ${q} `;
  for (let n = 3; n <= 5; n += 1) {
    for (let i = 0; i + n <= padded.length; i += 1) {
      feats.push(`c:${padded.slice(i, i + n)}`);
    }
  }
  return feats;
}

/** Matnni feature → tf-idf (L2 normlangan) vektoriga aylantiradi. */
function featurize(model: IntentModel, text: string): Map<number, number> {
  const q = normalizeText(text);
  const tokens = q.length ? q.split(" ") : [];
  const counts = new Map<string, number>();
  for (const f of [...wordNgrams(tokens), ...charNgrams(q)]) {
    counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  const index = vocabIndex!;
  const vec = new Map<number, number>();
  let normSq = 0;
  for (const [f, cnt] of counts) {
    const i = index.get(f);
    if (i === undefined) continue;
    const tfIdf = (1 + Math.log(cnt)) * (model.idf[i] ?? 0);
    if (tfIdf !== 0) {
      vec.set(i, tfIdf);
      normSq += tfIdf * tfIdf;
    }
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (const [i, v] of vec) vec.set(i, v / norm);
  }
  return vec;
}

/**
 * Model bo‘yicha intent taxminini qaytaradi.
 * Model yuklanmasa yoki matn juda bo‘sh bo‘lsa → null (rules fallback).
 */
export function predictIntent(text: string): IntentPrediction | null {
  const model = loadIntentModel();
  if (!model || !vocabIndex) return null;
  const q = text.trim();
  if (q.length < 2) return null;
  const vec = featurize(model, q);
  if (vec.size === 0) return null;

  let bestClass = -1;
  let bestScore = -Infinity;
  const scores: number[] = new Array(model.classes.length);
  for (let c = 0; c < model.classes.length; c += 1) {
    const row = model.weights[c];
    let s = model.bias[c] ?? 0;
    for (const [i, v] of vec) {
      const w = row[i];
      if (w) s += (w * model.weightScale) * v;
    }
    scores[c] = s;
    if (s > bestScore) {
      bestScore = s;
      bestClass = c;
    }
  }
  if (bestClass < 0) return null;
  // softmax (numerik barqaror uchun maxdan ayirish)
  let sum = 0;
  for (const s of scores) sum += Math.exp(s - bestScore);
  const confidence = 1 / sum;
  return { intent: model.classes[bestClass]!, confidence };
}

/** Model ishlaydiganmi va ishonch chegarasi qanday? */
export function modelThreshold(): number {
  return loadIntentModel()?.threshold ?? 0.35;
}
