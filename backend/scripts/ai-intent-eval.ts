/** Phase 3 — haqiqiy held-out aniqligi (sintetik 15k emas). */
import { loadHeldoutRows, loadTrainRows } from "../src/modules/ai/ai.intent.dataset";
import { detectIntent } from "../src/modules/ai/ai.intent";
import { predictLocalIntent, resetIntentModelCache } from "../src/modules/ai/ai.intent.model";
import { understand } from "../src/modules/ai/ai.understand";

function pct(ok: number, n: number): string {
  return `${((100 * ok) / n).toFixed(1)}% (${ok}/${n})`;
}

function main(): void {
  resetIntentModelCache();
  const held = loadHeldoutRows();
  const train = loadTrainRows();
  let rulesOk = 0;
  let localOk = 0;
  let stackOk = 0;
  const misses: string[] = [];
  for (const row of held) {
    const rules = detectIntent(row.q);
    const local = predictLocalIntent(row.q);
    const stack = understand(row.q);
    if (rules.intent === row.intent) rulesOk += 1;
    if (local?.intent === row.intent) localOk += 1;
    if (stack.intent === row.intent) stackOk += 1;
    else misses.push(`${row.intent} ← ${stack.intent} | ${row.q}`);
  }
  console.log(`train=${train.length} held-out=${held.length}`);
  console.log(`rules-only ${pct(rulesOk, held.length)}`);
  console.log(`local-only ${pct(localOk, held.length)}`);
  console.log(`understand() ${pct(stackOk, held.length)}`);
  if (misses.length) {
    console.log("misses:");
    for (const line of misses) console.log(`  ${line}`);
  }
  if (stackOk / held.length < 0.9) process.exitCode = 1;
}

main();
