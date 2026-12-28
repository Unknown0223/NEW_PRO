/** Phase 3 — so‘z, bigram va harf n-gram xususiyatlari. */
import { normalizeText } from "./ai.text";

const CHAR_N = 3;

export function intentTokens(text: string): string[] {
  const n = normalizeText(text).replace(/'/g, "");
  const words = n.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);
  const feats: string[] = [];
  for (const word of words) feats.push(`w:${word}`);
  for (let i = 0; i < words.length - 1; i++) feats.push(`b:${words[i]}_${words[i + 1]}`);
  const compact = ` ${n.replace(/\s+/g, " ")} `;
  for (let i = 0; i <= compact.length - CHAR_N; i++) {
    feats.push(`c:${compact.slice(i, i + CHAR_N)}`);
  }
  for (let i = 0; i <= compact.length - 4; i++) {
    feats.push(`d:${compact.slice(i, i + 4)}`);
  }
  return feats;
}

export function countFeatures(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

export function l2Normalize(values: number[]): number[] {
  let sum = 0;
  for (const value of values) sum += value * value;
  const norm = Math.sqrt(sum) || 1;
  return values.map((value) => value / norm);
}
