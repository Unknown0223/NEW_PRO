/** Phase 3 — train/held-out savollarni o‘qish (pure IO). */
import { existsSync, readFileSync } from "fs";
import { dirname, join } from "path";
import { normalizeText } from "./ai.text";

export type IntentExample = { q: string; intent: string };

export function normalizeQuestion(q: string): string {
  return normalizeText(q);
}

function dataDir(): string {
  const starts = [__dirname, process.cwd(), join(process.cwd(), "backend")];
  for (const start of starts) {
    let dir = start;
    for (let i = 0; i < 8; i++) {
      const candidate = join(dir, "data", "ai-intent");
      if (existsSync(join(candidate, "train.jsonl"))) return candidate;
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return join(process.cwd(), "data", "ai-intent");
}

export function intentDataDir(): string {
  return dataDir();
}

function parseJsonl(file: string): IntentExample[] {
  const raw = readFileSync(file, "utf8");
  const rows: IntentExample[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parsed = JSON.parse(trimmed) as IntentExample;
    if (!parsed?.q || !parsed?.intent) continue;
    rows.push({ q: parsed.q, intent: parsed.intent });
  }
  return rows;
}

export function loadTrainRows(): IntentExample[] {
  return parseJsonl(join(dataDir(), "train.jsonl"));
}

export function loadHeldoutRows(): IntentExample[] {
  return parseJsonl(join(dataDir(), "heldout.jsonl"));
}
