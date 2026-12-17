/**
 * Intent katalogini Python o‘qitish skripti uchun JSON export qiladi.
 *
 * Ishga tushirish (backend/ dan):
 *   npx tsx scripts/ai-export-intents.ts
 *
 * Chiqish: ai-service/data/intents.json
 * { "intents": [{ "name", "kind", "keywords" }], "writeIntents": [...], "examples": [...] }
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_INTENT_NAMES, WRITE_INTENT_NAMES } from "../src/modules/ai/ai.intent";
import { AI_EXAMPLES } from "../src/modules/ai/ai.registry";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, "../../ai-service/data");
mkdirSync(outDir, { recursive: true });

const payload = {
  generatedAt: new Date().toISOString(),
  intents: ALL_INTENT_NAMES.map((name) => ({ name })),
  writeIntents: [...WRITE_INTENT_NAMES],
  examples: AI_EXAMPLES
};

const outPath = resolve(outDir, "intents.json");
writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`OK → ${outPath} (${payload.intents.length} intent, ${AI_EXAMPLES.length} misol)`);
