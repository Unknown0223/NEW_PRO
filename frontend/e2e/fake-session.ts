import type { BrowserContext } from "@playwright/test";

/** `lib/auth-store` bilan mos kalit */
export const AUTH_STORAGE_KEY = "savdo-auth";

/** Haqiqiy JWT emas — faqat middleware + layout «kirgan» holatini imitatsiya qiladi. API so‘rovlari xato berishi mumkin. */
export const FAKE_ADMIN_SESSION_RAW = JSON.stringify({
  state: {
    accessToken: "e2e-placeholder-token",
    tenantSlug: "test1",
    role: "admin"
  },
  version: 0
});

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

/** Backend yo‘q holat: 401 sessiyani tozalaydi, 503 `/system-error` ga olib ketadi — shuning uchun 500. */
async function stubBackendUnavailable(context: BrowserContext) {
  await context.route(
    (url) =>
      LOCAL_HOSTS.has(url.hostname) &&
      (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")),
    (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "E2E_BACKEND_STUB" })
      })
  );
}

export async function installFakeAdminSession(context: BrowserContext) {
  await stubBackendUnavailable(context);
  await context.addCookies([
    {
      name: "sd_auth",
      value: "1",
      domain: "127.0.0.1",
      path: "/"
    }
  ]);
  await context.addInitScript(
    ({ key, raw }: { key: string; raw: string }) => {
      localStorage.setItem(key, raw);
    },
    { key: AUTH_STORAGE_KEY, raw: FAKE_ADMIN_SESSION_RAW }
  );
}
