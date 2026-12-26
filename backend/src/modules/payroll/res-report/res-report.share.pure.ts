import { createHmac, timingSafeEqual } from "node:crypto";
import type { TgInlineKeyboard } from "../../tg-app/tg-api";
import { isValidYmd } from "./res-report.settings.pure";

export const RES_SHARE_TOKEN_VERSION_PREFIX = "v1";
export const RES_SHARE_TTL_MIN_HOURS = 1;
export const RES_SHARE_TTL_MAX_HOURS = 720; // 30 kun
export const RES_SHARE_TTL_DEFAULT_HOURS = 168; // 7 kun

const KEY_DOMAIN = "salec:res-report-share:v1";

export type ResShareTokenPayload = {
  /** Tenant ID. */
  t: number;
  /** Hisobot yili. */
  y: number;
  /** Hisobot oyi (1..12). */
  m: number;
  /** Kesim sanasi (YYYY-MM-DD). */
  d: string;
  /** Tenant sozlamasidagi token versiyasi (bekor qilish uchun). */
  v: number;
  /** Vakant o'rinlar (0/1). */
  iv: 0 | 1;
  /** Yordamchi varaqlar (0/1, .xlsx yuklash uchun). */
  ih: 0 | 1;
  /** Amal qilish tugash vaqti (Unix soniya). */
  exp: number;
};

export type ResShareVerifyResult =
  | { ok: true; payload: ResShareTokenPayload }
  | { ok: false; reason: "malformed" | "bad_signature" | "expired" };

export type ResShareLinkBundle = {
  token: string;
  webUrl: string | null;
  downloadUrl: string | null;
  telegramKeyboard: TgInlineKeyboard | null;
  expiresAt: string;
  tokenVersion: number;
};

function deriveKey(secret: string): Buffer {
  return createHmac("sha256", secret).update(KEY_DOMAIN).digest();
}

function signBody(body: string, secret: string): string {
  return createHmac("sha256", deriveKey(secret)).update(body).digest("base64url");
}

function isValidPayload(raw: unknown): raw is ResShareTokenPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const o = raw as Record<string, unknown>;
  return (
    typeof o.t === "number" && Number.isInteger(o.t) && o.t > 0 &&
    typeof o.y === "number" && Number.isInteger(o.y) && o.y >= 2020 && o.y <= 2100 &&
    typeof o.m === "number" && Number.isInteger(o.m) && o.m >= 1 && o.m <= 12 &&
    typeof o.d === "string" && isValidYmd(o.d) &&
    typeof o.v === "number" && Number.isInteger(o.v) && o.v >= 1 &&
    (o.iv === 0 || o.iv === 1) &&
    (o.ih === 0 || o.ih === 1) &&
    typeof o.exp === "number" && Number.isInteger(o.exp) && o.exp > 0
  );
}

/** Tenant + oy/sana bilan cheklangan, muddatli va bekor qilinadigan HMAC ulashish tokeni. */
export function signResShareToken(payload: ResShareTokenPayload, secret: string): string {
  if (!secret || secret.length < 16) {
    throw new Error("RES_SHARE_SECRET_TOO_SHORT");
  }
  if (!isValidPayload(payload)) {
    throw new Error("RES_SHARE_PAYLOAD_INVALID");
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const body = `${RES_SHARE_TOKEN_VERSION_PREFIX}.${encoded}`;
  const sig = signBody(body, secret);
  return `${body}.${sig}`;
}

export function verifyResShareToken(
  token: string,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000)
): ResShareVerifyResult {
  if (!token || typeof token !== "string" || token.length > 512 || !secret || secret.length < 16) {
    return { ok: false, reason: "malformed" };
  }
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== RES_SHARE_TOKEN_VERSION_PREFIX || !parts[1] || !parts[2]) {
    return { ok: false, reason: "malformed" };
  }
  const body = `${parts[0]}.${parts[1]}`;
  const expectedSig = signBody(body, secret);
  let gotBuf: Buffer;
  let expBuf: Buffer;
  try {
    gotBuf = Buffer.from(parts[2], "base64url");
    expBuf = Buffer.from(expectedSig, "base64url");
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (gotBuf.length !== expBuf.length || !timingSafeEqual(gotBuf, expBuf)) {
    return { ok: false, reason: "bad_signature" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!isValidPayload(parsed)) {
    return { ok: false, reason: "malformed" };
  }
  if (parsed.exp <= nowSec) {
    return { ok: false, reason: "expired" };
  }
  return { ok: true, payload: parsed };
}

/** `https://example.com/foo` → `https://example.com`; noto'g'ri bo'lsa `""`. */
export function normalizeHttpOrigin(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") return "";
    return u.origin.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (h.startsWith("[") || h.includes(":")) return true; // IPv6 (masalan ::1)
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return !h.includes(".");
}

/** Telegram Bot API inline URL tugmasi faqat ochiq `https://` domenlarni qabul qiladi. */
export function isTelegramAllowedButtonUrl(raw: string | null | undefined): boolean {
  const s = (raw ?? "").trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return false;
    return !isPrivateOrLocalHost(u.hostname);
  } catch {
    return false;
  }
}

export function buildResShareUrls(input: {
  token: string;
  appOrigin: string;
  apiOrigin?: string;
  allowLocal?: boolean;
}): { webUrl: string | null; downloadUrl: string | null; telegramKeyboard: TgInlineKeyboard | null } {
  const app = normalizeHttpOrigin(input.appOrigin);
  if (!app) return { webUrl: null, downloadUrl: null, telegramKeyboard: null };
  const tgOk = isTelegramAllowedButtonUrl(app);
  if (!tgOk && !input.allowLocal) {
    return { webUrl: null, downloadUrl: null, telegramKeyboard: null };
  }
  const enc = encodeURIComponent(input.token);
  const webUrl = `${app}/res-report/${enc}`;

  const api = normalizeHttpOrigin(input.apiOrigin);
  const apiUsable = Boolean(api && (isTelegramAllowedButtonUrl(api) || (!tgOk && input.allowLocal)));
  const downloadUrl = apiUsable
    ? `${api}/api/public/res-report/${enc}/download`
    : `${webUrl}?download=1`;

  const telegramKeyboard: TgInlineKeyboard | null =
    tgOk && isTelegramAllowedButtonUrl(webUrl) && isTelegramAllowedButtonUrl(downloadUrl)
      ? {
          inline_keyboard: [
            [
              { text: "📊 Webda ochish", url: webUrl },
              { text: "📥 Excel yuklab olish", url: downloadUrl }
            ]
          ]
        }
      : null;

  return { webUrl, downloadUrl, telegramKeyboard };
}

export function createResShareLink(input: {
  tenantId: number;
  year: number;
  month: number;
  reportDateYmd: string;
  tokenVersion: number;
  includeVacantSlots: boolean;
  includeHelperSheets: boolean;
  ttlHours: number;
  secret: string;
  appOrigin: string;
  apiOrigin?: string;
  allowLocal?: boolean;
  nowSec?: number;
}): ResShareLinkBundle {
  const nowSec = input.nowSec ?? Math.floor(Date.now() / 1000);
  const clampedHours = Math.max(RES_SHARE_TTL_MIN_HOURS, Math.min(RES_SHARE_TTL_MAX_HOURS, Math.trunc(input.ttlHours || RES_SHARE_TTL_DEFAULT_HOURS)));
  const exp = nowSec + clampedHours * 3600;
  const tokenVersion = Math.max(1, Math.trunc(input.tokenVersion || 1));
  const token = signResShareToken(
    {
      t: input.tenantId,
      y: input.year,
      m: input.month,
      d: input.reportDateYmd,
      v: tokenVersion,
      iv: input.includeVacantSlots ? 1 : 0,
      ih: input.includeHelperSheets ? 1 : 0,
      exp
    },
    input.secret
  );
  const urls = buildResShareUrls({
    token,
    appOrigin: input.appOrigin,
    apiOrigin: input.apiOrigin,
    allowLocal: input.allowLocal
  });
  return {
    token,
    webUrl: urls.webUrl,
    downloadUrl: urls.downloadUrl,
    telegramKeyboard: urls.telegramKeyboard,
    expiresAt: new Date(exp * 1000).toISOString(),
    tokenVersion
  };
}
