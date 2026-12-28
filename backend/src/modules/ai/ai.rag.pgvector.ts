/** Phase 10 — ixtiyoriy pgvector FAQ. Kengaytma yo‘q bo‘lsa null, lokal qidiruv qoladi. */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { AI_CONFIG } from "./ai.config";
import { FAQ_CHUNKS } from "./ai.rag.corpus";
import {
  RAG_MIN_SCORE,
  RAG_VECTOR_DIM,
  cosineDense,
  hashEmbed,
  type FaqHit
} from "./ai.rag.retrieve.pure";

let probed: boolean | null = null;
let ready = false;
const PROBE_MS = 400;

async function withTimeout<T>(work: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), PROBE_MS);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function vectorLiteral(values: number[]): string {
  return `[${values.map((n) => (Number.isFinite(n) ? n.toFixed(8) : "0")).join(",")}]`;
}

async function extensionOn(): Promise<boolean> {
  if (probed !== null) return probed;
  try {
    const query = prisma.$queryRaw<Array<{ extname: string }>>(
      Prisma.sql`SELECT extname FROM pg_extension WHERE extname = 'vector'`
    );
    void query.catch(() => undefined);
    const rows = await withTimeout(query, [] as Array<{ extname: string }>);
    probed = rows.length > 0;
  } catch {
    probed = false;
  }
  return probed;
}

async function ensureTable(): Promise<boolean> {
  if (ready) return true;
  if (!(await extensionOn())) return false;
  try {
    await prisma.$executeRaw(
      Prisma.sql`CREATE TABLE IF NOT EXISTS ai_faq_chunks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        embedding vector(${Prisma.raw(String(RAG_VECTOR_DIM))}) NOT NULL
      )`
    );
    for (const chunk of FAQ_CHUNKS) {
      const literal = vectorLiteral(hashEmbed(`${chunk.title} ${chunk.body} ${chunk.hints.join(" ")}`));
      await prisma.$executeRaw(
        Prisma.sql`INSERT INTO ai_faq_chunks (id, title, body, embedding)
          VALUES (${chunk.id}, ${chunk.title}, ${chunk.body}, ${literal}::vector)
          ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body, embedding = EXCLUDED.embedding`
      );
    }
    ready = true;
    return true;
  } catch {
    ready = false;
    return false;
  }
}

/** pgvector yoqilgan va kengaytma bor bo‘lsa qidiradi; aks holda null. */
export async function retrieveFaqPgvector(question: string): Promise<FaqHit | null> {
  if (!AI_CONFIG.ragPgvector) return null;
  const q = (question ?? "").trim();
  if (!q) return null;
  if (!(await ensureTable())) return null;
  try {
    const literal = vectorLiteral(hashEmbed(q));
    const rows = await prisma.$queryRaw<Array<{ id: string; title: string; body: string; score: number }>>(
      Prisma.sql`SELECT id, title, body, (1 - (embedding <=> ${literal}::vector))::float8 AS score
        FROM ai_faq_chunks
        ORDER BY embedding <=> ${literal}::vector
        LIMIT 1`
    );
    const row = rows[0];
    if (!row) return null;
    const chunk = FAQ_CHUNKS.find((item) => item.id === row.id);
    if (!chunk) return null;
    const score = Number(row.score);
    const hashed = cosineDense(hashEmbed(q), hashEmbed(`${chunk.title} ${chunk.body} ${chunk.hints.join(" ")}`));
    const best = Number.isFinite(score) ? score : hashed;
    if (best < RAG_MIN_SCORE) return null;
    return { chunk, score: best };
  } catch {
    return null;
  }
}
