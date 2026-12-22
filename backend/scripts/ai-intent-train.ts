/** Phase 3 — train.jsonl dan lokal intent modelini yozadi. Held-out ishlatilmaydi. */
import { writeFileSync } from "fs";
import { join } from "path";
import { intentDataDir, loadHeldoutRows, loadTrainRows, normalizeQuestion } from "../src/modules/ai/ai.intent.dataset";
import { fitIntentModel } from "../src/modules/ai/ai.intent.fit";

function assertNoLeak(): void {
  const held = new Set(loadHeldoutRows().map((row) => normalizeQuestion(row.q)));
  const leak = loadTrainRows().filter((row) => held.has(normalizeQuestion(row.q)));
  if (leak.length) {
    throw new Error(`held-out train ga sizib chiqdi: ${leak.length}`);
  }
}

function main(): void {
  assertNoLeak();
  const train = loadTrainRows();
  const model = fitIntentModel(train);
  const out = join(intentDataDir(), "model.json");
  writeFileSync(out, JSON.stringify(model), "utf8");
  console.log(`trained ${train.length} rows, labels=${model.labels.length}, vocab=${model.vocab.length}`);
  console.log(`wrote ${out}`);
}

main();
