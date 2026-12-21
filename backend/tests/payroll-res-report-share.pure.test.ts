import { describe, expect, it } from "vitest";
import {
  DEFAULT_RES_TELEGRAM_SETTINGS,
  mergeResTelegramSettings,
  normalizeResTelegramSettings
} from "../src/modules/payroll/res-report/res-report.settings.pure";
import {
  buildResShareUrls,
  createResShareLink,
  isTelegramAllowedButtonUrl,
  normalizeHttpOrigin,
  signResShareToken,
  verifyResShareToken,
  type ResShareTokenPayload
} from "../src/modules/payroll/res-report/res-report.share.pure";

const SECRET = "test-res-report-share-secret-0123456789";
const NOW = 1_766_000_000;

const samplePayload: ResShareTokenPayload = {
  t: 7,
  y: 2026,
  m: 11,
  d: "2026-11-28",
  v: 3,
  iv: 1,
  ih: 0,
  exp: NOW + 3600
};

describe("res-report share token & Telegram button URLs (pure)", () => {
  it("signs and verifies a valid token round-trip", () => {
    const token = signResShareToken(samplePayload, SECRET);
    expect(token.startsWith("v1.")).toBe(true);
    expect(token.split(".")).toHaveLength(3);
    const res = verifyResShareToken(token, SECRET, NOW + 60);
    expect(res).toEqual({ ok: true, payload: samplePayload });
  });

  it("rejects tampered payload, tampered signature, wrong secret, malformed, and expired tokens", () => {
    const token = signResShareToken(samplePayload, SECRET);
    const [ver, body, sig] = token.split(".");
    const tamperedBody = Buffer.from(JSON.stringify({ ...samplePayload, t: 999 }), "utf8").toString("base64url");
    expect(verifyResShareToken(`${ver}.${tamperedBody}.${sig}`, SECRET, NOW)).toEqual({
      ok: false,
      reason: "bad_signature"
    });
    const flippedSig = (sig![0] === "A" ? "B" : "A") + sig!.slice(1);
    expect(verifyResShareToken(`${ver}.${body}.${flippedSig}`, SECRET, NOW)).toEqual({
      ok: false,
      reason: "bad_signature"
    });
    expect(verifyResShareToken(token, "another-secret-0123456789abcdef", NOW)).toEqual({
      ok: false,
      reason: "bad_signature"
    });
    expect(verifyResShareToken("v2.abc.def", SECRET, NOW)).toEqual({ ok: false, reason: "malformed" });
    expect(verifyResShareToken("not-a-token", SECRET, NOW)).toEqual({ ok: false, reason: "malformed" });
    expect(verifyResShareToken("", SECRET, NOW)).toEqual({ ok: false, reason: "malformed" });
    expect(verifyResShareToken(token, SECRET, samplePayload.exp)).toEqual({ ok: false, reason: "expired" });
    expect(verifyResShareToken(token, SECRET, samplePayload.exp + 1)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects short secrets and invalid payloads on sign", () => {
    expect(() => signResShareToken(samplePayload, "short")).toThrow("RES_SHARE_SECRET_TOO_SHORT");
    expect(() => signResShareToken({ ...samplePayload, d: "2026-02-30" }, SECRET)).toThrow("RES_SHARE_PAYLOAD_INVALID");
    expect(() => signResShareToken({ ...samplePayload, t: 0 }, SECRET)).toThrow("RES_SHARE_PAYLOAD_INVALID");
  });

  it("validates Telegram-allowed HTTPS URLs strictly", () => {
    expect(normalizeHttpOrigin("https://salesarena.sale/users/salary/")).toBe("https://salesarena.sale");
    expect(normalizeHttpOrigin("javascript:alert(1)")).toBe("");
    expect(normalizeHttpOrigin("")).toBe("");

    expect(isTelegramAllowedButtonUrl("https://salesarena.sale/res-report/abc")).toBe(true);
    expect(isTelegramAllowedButtonUrl("https://panel.my-company.uz:8443/x")).toBe(true);

    expect(isTelegramAllowedButtonUrl("http://salesarena.sale/res-report/abc")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://localhost:3000/x")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://127.0.0.1:3000/x")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://192.168.1.50/x")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://10.0.0.5/x")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://172.16.0.5/x")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://[::1]/x")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://intranet.local/x")).toBe(false);
    expect(isTelegramAllowedButtonUrl("https://backend/x")).toBe(false);
  });

  it("builds Telegram keyboard with direct API download when apiOrigin is provided, else ?download=1", () => {
    const token = "v1.abc.def";
    const withApi = buildResShareUrls({
      token,
      appOrigin: "https://salesarena.sale/",
      apiOrigin: "https://api.salesarena.sale/"
    });
    expect(withApi.webUrl).toBe("https://salesarena.sale/res-report/v1.abc.def");
    expect(withApi.downloadUrl).toBe("https://api.salesarena.sale/api/public/res-report/v1.abc.def/download");
    expect(withApi.telegramKeyboard?.inline_keyboard[0]).toEqual([
      { text: "📊 Webda ochish", url: withApi.webUrl },
      { text: "📥 Excel yuklab olish", url: withApi.downloadUrl }
    ]);

    const frontOnly = buildResShareUrls({ token, appOrigin: "https://salesarena.sale" });
    expect(frontOnly.downloadUrl).toBe("https://salesarena.sale/res-report/v1.abc.def?download=1");
    expect(frontOnly.telegramKeyboard?.inline_keyboard[0]?.[1]?.url).toBe(frontOnly.downloadUrl);

    const localBlocked = buildResShareUrls({ token, appOrigin: "http://localhost:3000" });
    expect(localBlocked).toEqual({ webUrl: null, downloadUrl: null, telegramKeyboard: null });

    const localAllowed = buildResShareUrls({ token, appOrigin: "http://localhost:3000", allowLocal: true });
    expect(localAllowed.webUrl).toBe("http://localhost:3000/res-report/v1.abc.def");
    expect(localAllowed.downloadUrl).toBe("http://localhost:3000/res-report/v1.abc.def?download=1");
    expect(localAllowed.telegramKeyboard).toBeNull();
  });

  it("creates full share link bundle and clamps TTL bounds", () => {
    const link = createResShareLink({
      tenantId: 4,
      year: 2026,
      month: 12,
      reportDateYmd: "2026-12-17",
      tokenVersion: 2,
      includeVacantSlots: false,
      includeHelperSheets: true,
      ttlHours: 9999,
      secret: SECRET,
      appOrigin: "https://salesarena.sale",
      nowSec: NOW
    });
    expect(link.tokenVersion).toBe(2);
    expect(link.expiresAt).toBe(new Date((NOW + 720 * 3600) * 1000).toISOString());
    const verified = verifyResShareToken(link.token, SECRET, NOW + 10);
    expect(verified).toEqual({
      ok: true,
      payload: { t: 4, y: 2026, m: 12, d: "2026-12-17", v: 2, iv: 0, ih: 1, exp: NOW + 720 * 3600 }
    });
  });

  it("normalizes and merges share settings without exposing token version to PATCH", () => {
    expect(DEFAULT_RES_TELEGRAM_SETTINGS.includeWebLink).toBe(true);
    expect(DEFAULT_RES_TELEGRAM_SETTINGS.shareTtlHours).toBe(168);
    expect(DEFAULT_RES_TELEGRAM_SETTINGS.shareTokenVersion).toBe(1);

    const norm = normalizeResTelegramSettings({
      includeWebLink: false,
      shareTtlHours: 5000,
      publicWebUrl: " https://panel.example.com/// ",
      shareTokenVersion: 5
    });
    expect(norm.includeWebLink).toBe(false);
    expect(norm.shareTtlHours).toBe(720);
    expect(norm.publicWebUrl).toBe("https://panel.example.com");
    expect(norm.shareTokenVersion).toBe(5);

    const merged = mergeResTelegramSettings(norm, { includeWebLink: true, shareTtlHours: 0, publicWebUrl: "https://a.uz/" });
    expect(merged.includeWebLink).toBe(true);
    expect(merged.shareTtlHours).toBe(1);
    expect(merged.publicWebUrl).toBe("https://a.uz");
    expect(merged.shareTokenVersion).toBe(5);
  });
});
