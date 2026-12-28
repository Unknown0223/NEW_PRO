/** Phase 3 — lokal intent modelini yuklash va bashorat (tarmoq yo‘q). */
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { intentDataDir } from "./ai.intent.dataset";
import { predictWithModel, type IntentModelArtifact } from "./ai.intent.fit";
import { isKnownIntent } from "./ai.intent";

export type LocalIntentPred = { intent: string; confidence: number };

let cached: IntentModelArtifact | null | undefined;

function modelPath(): string {
  return join(intentDataDir(), "model.json");
}

export function loadIntentModel(): IntentModelArtifact | null {
  if (cached !== undefined) return cached;
  const path = modelPath();
  if (!existsSync(path)) {
    cached = null;
    return null;
  }
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as IntentModelArtifact;
    if (!parsed?.labels?.length || !parsed.vocab?.length || !parsed.weights?.length) {
      cached = null;
      return null;
    }
    cached = parsed;
    return cached;
  } catch {
    cached = null;
    return null;
  }
}

/** Testlar uchun keshni tozalash. */
export function resetIntentModelCache(): void {
  cached = undefined;
}

export function predictLocalIntent(question: string): LocalIntentPred | null {
  const model = loadIntentModel();
  if (!model) return null;
  const pred = predictWithModel(question, model);
  if (!isKnownIntent(pred.intent)) return null;
  return pred;
}
