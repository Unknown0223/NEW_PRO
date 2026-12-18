/**
 * Lokal PostgreSQL (Docker'siz, embedded-postgres).
 *
 * Ishga tushirish:  node scripts/dev-db.mjs
 * Data:             .pgdata/  (gitignore)
 * Port:             15432  (backend/.env DATABASE_URL bilan mos)
 * DB:               savdo_db
 * Login:            postgres / postgres
 */
import EmbeddedPostgres from "embedded-postgres";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", ".pgdata");
const PORT = Number(process.env.PG_PORT || 15432);

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: PORT,
  persistent: true
});

async function main() {
  const fs = await import("node:fs");
  const initialised = fs.existsSync(path.join(dataDir, "PG_VERSION"));
  if (!initialised) {
    console.log("[pg] initialising cluster at", dataDir);
    await pg.initialise();
  }
  console.log(`[pg] starting on 127.0.0.1:${PORT}…`);
  await pg.start();

  // DB yaratish (mavjud bo'lsa xato bermaydi)
  try {
    await pg.createDatabase("savdo_db");
    console.log("[pg] database 'savdo_db' created");
  } catch (e) {
    if (!/already exists/i.test(String(e?.message ?? e))) {
      console.warn("[pg] createDatabase:", String(e?.message ?? e));
    }
  }
  console.log(`[pg] ready → postgresql://postgres:postgres@127.0.0.1:${PORT}/savdo_db`);

  // To'xtatish: SIGINT/SIGTERM
  const shutdown = async () => {
    console.log("\n[pg] stopping…");
    try {
      await pg.stop();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[pg] failed:", err);
  process.exit(1);
});
