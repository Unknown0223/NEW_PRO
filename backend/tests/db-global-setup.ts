/**
 * Integration testlar uchun DB holatini aniqlaydi.
 *
 * Agar `DATABASE_URL` ko‘rsatilgan va TCP orqali ulansa — `.db-integration-ready`
 * markeriga `1` yoziladi, aks holda `0`. Keyin integration testlar shu marker
 * bo‘yicha skip qilinadi.
 *
 * E’tibor: bu yerda `PrismaClient`/`migrate` ishlatilmaydi — ular query engine
 * talab qiladi va tarmoq cheklangan muhitda unhandled rejection beradi.
 * Faqat oddiy TCP probe ishlatiladi.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createConnection } from "node:net";

const MARKER = resolve(__dirname, "../.db-integration-ready");

function probeTcp(host: string, port: number, timeoutMs = 3000): Promise<boolean> {
  return new Promise((resolveP) => {
    const socket = createConnection({ host, port });
    const done = (ok: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolveP(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

/** `postgres://user:pass@host:port/db` → { host, port } (oddiy parser, bog‘liqliksiz). */
function parsePgTarget(url: string): { host: string; port: number } {
  try {
    const u = new URL(url);
    return { host: u.hostname || "127.0.0.1", port: Number(u.port || 5432) };
  } catch {
    return { host: "127.0.0.1", port: 5432 };
  }
}

export default async function globalSetup(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    writeFileSync(MARKER, "0");
    return;
  }
  try {
    const { host, port } = parsePgTarget(url);
    const ok = await probeTcp(host, port);
    writeFileSync(MARKER, ok ? "1" : "0");
  } catch {
    writeFileSync(MARKER, "0");
  }
}
