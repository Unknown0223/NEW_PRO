#!/usr/bin/env node
/**
 * SALEC — migratsiyalarni Prisma native engine'siz qo'llash.
 *
 * Sabab: `prisma migrate deploy` uchun schema-engine binarisi
 * (binaries.prisma.sh) yuklab olinishi kerak; bu manba tarmoqda yopiq
 * bo'lgan muhitlarda u ishlamaydi. Bu skript esa Prisma'ning o'z
 * migration.sql fayllarini (prisma/migrations/…/migration.sql) ketma-ket
 * bajaradi — qo'shimcha binary talab qilmaydi.
 *
 * Ishlatish (backend/ katalogidan):
 *   node scripts/migrate.mjs            # migratsiyalarni bajarish
 *   node scripts/migrate.mjs --status   # faqat holatni ko'rsatish
 *
 * Xavfsizlik / idempotentlik:
 *   - Mavjud DB (users jadvali bor, lekin yozilmagan) → barcha
 *     migratsiyalar "allaqachon bajarilgan" deb belgilanadi, hech narsa
 *     qayta ishga tushmaydi.
 *   - Qisman bajarilgan holat → salec_migrations jadvalidan qolganlari
 *     davom ettiriladi.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(BACKEND_ROOT, "prisma", "migrations");
const MARKER_TABLE = "salec_migrations";

/** .env faylidan DATABASE_URL o'qish (dotenv'siz, bog'liqliksiz). */
function loadDatabaseUrl() {
  // Standart konvensiya: tashqi muhit o'zgaruvchisi .env dan ustun.
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(BACKEND_ROOT, ".env");
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*DATABASE_URL\s*=\s*(.*)\s*$/);
      if (m) {
        return m[1].replace(/^["']|["']$/g, "").trim();
      }
    }
  }
  throw new Error("DATABASE_URL topilmadi (backend/.env yoki muhit o'zgaruvchisi)");
}

/** Migratsiya fayllarini prisma tartibida (timestamp bo'yicha) ro'yxatlash. */
function listMigrations() {
  if (!existsSync(MIGRATIONS_DIR)) {
    throw new Error(`Migratsiya katalogi topilmadi: ${MIGRATIONS_DIR}`);
  }
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((name) => ({ name, file: path.join(MIGRATIONS_DIR, name, "migration.sql") }))
    .filter((m) => existsSync(m.file));
}

async function main() {
  const statusOnly = process.argv.includes("--status");
  const databaseUrl = loadDatabaseUrl();
  const migrations = listMigrations();

  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  console.log(`[migrate] baza: ${databaseUrl.replace(/:[^:@/]+@/, ":***@")}`);
  console.log(`[migrate] topildi: ${migrations.length} ta migratsiya`);

  try {
    // Belgilash jadvali (idempotent qayta ishga tushirish uchun)
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${MARKER_TABLE} (
        name       text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    // Ba'zi migratsiyalar Prisma'ning ichki jadvaliga murojaat qiladi
    // (eski yozuvni tozalash) — yangi bazada u jadval bo'lmasligi mumkin.
    await client.query(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        id                  VARCHAR(36)  NOT NULL PRIMARY KEY,
        checksum            VARCHAR(64)  NOT NULL,
        finished_at         TIMESTAMPTZ,
        migration_name      VARCHAR(255) NOT NULL,
        logs                TEXT,
        rolled_back_at      TIMESTAMPTZ,
        started_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
        applied_steps_count INTEGER       NOT NULL DEFAULT 0
      )
    `);

    const appliedRows = await client.query(`SELECT name FROM ${MARKER_TABLE}`);
    const applied = new Set(appliedRows.rows.map((r) => r.name));

    const usersProbe = await client.query(`SELECT to_regclass('public.users') AS t`);
    const usersExists = Boolean(usersProbe.rows[0].t);

    if (statusOnly) {
      console.log(`[migrate] bajarilgan: ${applied.size}/${migrations.length}`);
      console.log(`[migrate] users jadvali: ${usersExists ? "bor" : "yo'q"}`);
      return;
    }

    // Eski (qo'lda qo'llangan) DB: users bor, lekin belgilar yo'q →
    // qayta bajarish o'rniga barchasini "bajarilgan" deb belgilaymiz.
    if (usersExists && applied.size === 0) {
      for (const m of migrations) {
        await client.query(`INSERT INTO ${MARKER_TABLE} (name) VALUES ($1) ON CONFLICT DO NOTHING`, [m.name]);
      }
      console.log(`[migrate] DB allaqachon ko'rinishda migratsiya qilingan — ${migrations.length} ta belgilandi, hech narsa qayta bajarilmadi.`);
      return;
    }

    const pending = migrations.filter((m) => !applied.has(m.name));
    if (pending.length === 0) {
      console.log(`[migrate] hammasi yangi — qo'shimcha ish yo'q (${applied.size}/${migrations.length}).`);
      return;
    }

    console.log(`[migrate] bajariladi: ${pending.length} ta (qolgan: ${applied.size} ta allaqachon bajarilgan)`);
    let done = 0;
    for (const m of pending) {
      const sql = readFileSync(m.file, "utf8");
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(`INSERT INTO ${MARKER_TABLE} (name) VALUES ($1)`, [m.name]);
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        console.error(`[migrate] XATO: ${m.name}`);
        console.error(`  → ${err.message}`);
        console.error(`  → Qisman qolgan holat: qayta ishga tushiring — qilingan migratsiya qayta bajarilmaydi (belgilanmagan).`);
        process.exitCode = 1;
        return;
      }
      done += 1;
      if (done % 25 === 0 || done === pending.length) {
        console.log(`[migrate]   ${done}/${pending.length} ✓`);
      }
    }
    console.log(`[migrate] TAYYOR: ${done} ta yangi migratsiya bajarildi (jami ${migrations.length}).`);
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error("[migrate] xato:", err.message);
  process.exit(1);
});
