/** Phase 3 — TF-IDF + multinomial logistic (kichik lokal model). */
import type { IntentExample } from "./ai.intent.dataset";
import { countFeatures, intentTokens, l2Normalize } from "./ai.intent.features";

export type IntentModelArtifact = {
  version: 1;
  labels: string[];
  vocab: string[];
  idf: number[];
  weights: number[][];
  bias: number[];
};

const MAX_VOCAB = 4500;
const EPOCHS = 70;
const LR = 0.4;
const L2 = 0.0004;

function buildVocab(docs: Map<string, number>[]): { vocab: string[]; idf: number[] } {
  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const key of doc.keys()) df.set(key, (df.get(key) ?? 0) + 1);
  }
  const ranked = [...df.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const vocab = ranked.slice(0, MAX_VOCAB).map(([key]) => key);
  const n = docs.length;
  const idf = vocab.map((key) => Math.log((n + 1) / ((df.get(key) ?? 0) + 1)) + 1);
  return { vocab, idf };
}

export function vectorize(
  text: string,
  vocab: string[],
  idf: number[],
  index: Map<string, number>
): number[] {
  const counts = countFeatures(intentTokens(text));
  const values = new Array<number>(vocab.length).fill(0);
  for (const [key, tf] of counts) {
    const i = index.get(key);
    if (i === undefined) continue;
    values[i] = (1 + Math.log(tf)) * (idf[i] ?? 1);
  }
  return l2Normalize(values);
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map((value) => Math.exp(value - max));
  const sum = exps.reduce((acc, value) => acc + value, 0) || 1;
  return exps.map((value) => value / sum);
}

function scores(vec: number[], weights: number[][], bias: number[]): number[] {
  return weights.map((row, k) => {
    let sum = bias[k] ?? 0;
    for (let i = 0; i < vec.length; i++) sum += (row[i] ?? 0) * (vec[i] ?? 0);
    return sum;
  });
}

export function fitIntentModel(rows: IntentExample[]): IntentModelArtifact {
  const labels = [...new Set(rows.map((row) => row.intent))].sort();
  const labelIndex = new Map(labels.map((name, i) => [name, i]));
  const docs = rows.map((row) => countFeatures(intentTokens(row.q)));
  const { vocab, idf } = buildVocab(docs);
  const index = new Map(vocab.map((key, i) => [key, i]));
  const xs = rows.map((row) => vectorize(row.q, vocab, idf, index));
  const ys = rows.map((row) => labelIndex.get(row.intent) ?? 0);
  const weights = labels.map(() => new Array<number>(vocab.length).fill(0));
  const bias = labels.map(() => 0);

  for (let epoch = 0; epoch < EPOCHS; epoch++) {
    const order = xs.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = (epoch * 17 + i * 31) % (i + 1);
      const tmp = order[i]!;
      order[i] = order[j]!;
      order[j] = tmp;
    }
    for (const n of order) {
      const vec = xs[n]!;
      const probs = softmax(scores(vec, weights, bias));
      const y = ys[n]!;
      for (let k = 0; k < labels.length; k++) {
        const err = (probs[k] ?? 0) - (k === y ? 1 : 0);
        bias[k] = (bias[k] ?? 0) - LR * err;
        const row = weights[k]!;
        for (let i = 0; i < vec.length; i++) {
          const x = vec[i] ?? 0;
          if (x === 0) continue;
          row[i] = (row[i] ?? 0) - LR * (err * x + L2 * (row[i] ?? 0));
        }
      }
    }
  }

  return { version: 1, labels, vocab, idf, weights, bias };
}

export function predictWithModel(
  text: string,
  model: IntentModelArtifact
): { intent: string; confidence: number } {
  const index = new Map(model.vocab.map((key, i) => [key, i]));
  const vec = vectorize(text, model.vocab, model.idf, index);
  const probs = softmax(scores(vec, model.weights, model.bias));
  let best = 0;
  for (let i = 1; i < probs.length; i++) {
    if ((probs[i] ?? 0) > (probs[best] ?? 0)) best = i;
  }
  return { intent: model.labels[best] ?? "help.capabilities", confidence: probs[best] ?? 0 };
}
