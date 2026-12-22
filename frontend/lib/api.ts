import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { decodeAccessTokenTenantSlug, useAuthStore } from "@/lib/auth-store";
import { emitMePermissionsRefreshNeeded } from "@/lib/me-permissions";
import { readPersistedAuth } from "@/lib/persisted-auth";
import {
  backoffMsBeforeTransientRetry,
  isIdempotentHttpMethod,
  isTransientHttpStatus,
  shouldRetryIdempotentRequestOnce
} from "@/lib/api-retry-policy";
import { isErrorCode } from "@/components/errors/error-data";
import { isPublicCapabilityPath } from "@/lib/public-capability-path";
import { loginUrlWithReturn } from "@/lib/session-idle";

const fromEnv = process.env.NEXT_PUBLIC_API_URL?.trim();

/** Axios `baseURL`: dev + proxy bo‘lsa bo‘sh — so‘rovlar joriy origin (`/api/...`). */
const baseURL =
  fromEnv != null && fromEnv !== ""
    ? fromEnv
    : process.env.NODE_ENV === "development"
      ? typeof window !== "undefined"
        ? ""
        : process.env.INTERNAL_API_BASE?.trim() || "http://127.0.0.1:18080"
      : typeof window !== "undefined"
        ? window.location.origin
        : "";

/**
 * `EventSource` / `new URL` uchun to‘liq origin.
 * Dev + proxy: `window.location.origin`; SSR yoki `NEXT_PUBLIC_API_URL` — mos ravishda.
 */
export function resolveApiOrigin(): string {
  if (fromEnv != null && fromEnv !== "") {
    try {
      return new URL(fromEnv).origin;
    } catch {
      return fromEnv.replace(/\/$/, "");
    }
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return process.env.INTERNAL_API_BASE?.trim() || "http://127.0.0.1:18080";
}

function authRefreshAbsoluteUrl(): string {
  if (!baseURL) return "/auth/refresh";
  return `${baseURL.replace(/\/$/, "")}/auth/refresh`;
}

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
  withCredentials: true
});

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean; _transientRetry?: boolean };

/** Backend `sendApiError` / global handler bilan mos JSON xato tanasi */
type ApiErrorResponseBody = {
  error?: string;
  message?: string;
  requestId?: string;
  details?: unknown;
};

function pickRequestIdFromAxiosError(error: AxiosError<ApiErrorResponseBody>): string | undefined {
  const raw = error.response?.headers?.["x-request-id"] ?? error.response?.data?.requestId;
  if (typeof raw === "string" && raw.trim() !== "") return raw.trim();
  return undefined;
}

/** Axios xatolaridan `requestId` (header `x-request-id` yoki JSON `requestId`). */
export function getRequestIdFromApiError(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const ax = error as AxiosError<ApiErrorResponseBody> & { requestId?: string };
  if (typeof ax.requestId === "string" && ax.requestId.trim() !== "") return ax.requestId.trim();
  return pickRequestIdFromAxiosError(ax);
}

/** Qo‘llab-quvvatlash uchun qisqa qator (toastga sig‘adi); `requestId` bo‘lmasa bo‘sh. */
export function formatApiSupportReference(requestId?: string): string {
  const id = requestId?.trim();
  if (!id) return "";
  return `код: ${id}`;
}

let refreshInFlight: Promise<string | null> | null = null;

function decodeJwtExpMs(token: string | null | undefined): number | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const payload = parts[1]!;
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4;
    const padded = pad ? b64 + "=".repeat(4 - pad) : b64;
    const parsed = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof parsed.exp !== "number") return null;
    return parsed.exp * 1000;
  } catch {
    return null;
  }
}

function isAuthEndpointNoRefresh(url: string | undefined): boolean {
  const u = String(url ?? "");
  return u.includes("/auth/login") || u.includes("/auth/logout") || u.includes("/auth/refresh");
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const store = useAuthStore.getState();
    const disk = readPersistedAuth();
    const refreshToken = store.refreshToken ?? disk.refreshToken;
    try {
      const { data } = await axios.post<{ accessToken: string; refreshToken: string }>(
        authRefreshAbsoluteUrl(),
        refreshToken ? { refreshToken } : {},
        { withCredentials: true }
      );
      const prevSlug = store.tenantSlug ?? disk.tenantSlug;
      const slugFromJwt = decodeAccessTokenTenantSlug(data.accessToken);
      store.setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        tenantSlug: slugFromJwt ?? prevSlug ?? undefined
      });
      return data.accessToken;
    } catch (err) {
      const refreshStatus = axios.isAxiosError(err) ? err.response?.status : undefined;
      const refreshBody = (axios.isAxiosError(err) ? err.response?.data : undefined) as
        | ApiErrorResponseBody
        | undefined;
      // Faqat aniq rad etilgan refresh — tarmoq xatosi uchun sessiyani saqlab qolamiz
      if (refreshStatus === 401 || refreshStatus === 403) {
        store.clearSession();
        const deny = loginDenyReasonFromBody(refreshStatus, refreshBody ?? {});
        if (deny) {
          redirectToLoginIfBrowser(deny);
        }
      }
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

/** Sahifa yangilanganda HttpOnly cookie orqali access token tiklash. */
export async function restoreSessionFromCookie(): Promise<string | null> {
  return refreshAccessTokenSingleFlight();
}

function redirectToLoginIfBrowser(reason?: "session_ended" | "app_access_denied" | "user_not_on_slot" | "web_access_denied") {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith("/login")) return;
  if (isPublicCapabilityPath(window.location.pathname)) return;
  const base = loginUrlWithReturn(window.location.pathname, window.location.search);
  const url = new URL(base, window.location.origin);
  if (reason) url.searchParams.set("reason", reason);
  window.location.assign(`${url.pathname}${url.search}`);
}

export const DAY_OFF_PATH = "/day-off";

function redirectToDayOffIfBrowser() {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  if (path.startsWith(DAY_OFF_PATH) || path.startsWith("/login")) return;
  if (isPublicCapabilityPath(path)) return;
  window.location.assign(DAY_OFF_PATH);
}

let lastInfraErrorRedirectAt = 0;

/** 429/502/503/504 — qayta urinishdan keyin to‘liq tizim sahifasi. */
function redirectToSystemErrorIfBrowser(
  status: number | undefined,
  opts?: { retryAfter?: string; requestId?: string; url?: string }
) {
  if (typeof window === "undefined") return;
  if (!isErrorCode(status) || !isTransientHttpStatus(status)) return;
  const path = window.location.pathname;
  if (path.startsWith("/system-error") || path.startsWith("/login")) return;
  const url = String(opts?.url ?? "");
  // Poll / fon so‘rovlari sahifani yormasin
  if (
    /me-permissions|ui-preferences|notifications|heartbeat|presence|work-slots\/live/i.test(url)
  ) {
    return;
  }
  const now = Date.now();
  if (now - lastInfraErrorRedirectAt < 10_000) return;
  lastInfraErrorRedirectAt = now;
  const q = new URLSearchParams({ code: String(status) });
  if (opts?.retryAfter) q.set("retryAfter", opts.retryAfter);
  if (opts?.requestId) q.set("ref", opts.requestId);
  window.location.assign(`/system-error?${q.toString()}`);
}

/** Backend «boshqa qurilmada kirildi / admin tugatdi» signali. */
function isSessionRevoked(status: number | undefined, body: ApiErrorResponseBody): boolean {
  return status === 401 && body?.error === "SESSION_REVOKED";
}

/** Ilova kirish o‘chirilgan yoki ishchi o‘rin yo‘q — sessiya yopiladi. */
function loginDenyReasonFromBody(
  status: number | undefined,
  body: ApiErrorResponseBody
): "app_access_denied" | "user_not_on_slot" | "web_access_denied" | null {
  if (status !== 403) return null;
  if (body?.error === "APP_ACCESS_DENIED") return "app_access_denied";
  if (body?.error === "USER_NOT_ON_SLOT") return "user_not_on_slot";
  if (body?.error === "WEB_ACCESS_DENIED") return "web_access_denied";
  return null;
}

api.interceptors.request.use(async (config) => {
  const method = String(config.method ?? "get").toLowerCase();
  const rt = config.responseType;
  const dropJsonContentType =
    (typeof FormData !== "undefined" && config.data instanceof FormData) ||
    method === "get" ||
    method === "head" ||
    rt === "blob" ||
    rt === "arraybuffer";
  // GET/blob da default application/json ba'zi serverlarni body kutishga majbur qiladi.
  if (dropJsonContentType && config.headers) {
    const h = config.headers as { delete?: (k: string) => void; set?: (k: string, v: string) => void } &
      Record<string, unknown>;
    if (typeof h.delete === "function") {
      h.delete("Content-Type");
      h.delete("content-type");
    } else {
      delete h["Content-Type"];
      delete h["content-type"];
    }
  }
  if (typeof window !== "undefined") {
    if (isPublicCapabilityPath(window.location.pathname)) return config;
    const fromStore = useAuthStore.getState().accessToken;
    const fromDisk = readPersistedAuth().accessToken;
    let accessToken = fromStore ?? fromDisk;
    const isRefreshCall = String(config.url ?? "").includes("/auth/refresh");
    const skipProactiveRefresh = isRefreshCall || isAuthEndpointNoRefresh(config.url);
    const expMs = decodeJwtExpMs(accessToken);
    const almostExpired = expMs != null && expMs - Date.now() < 15_000;
    if (!skipProactiveRefresh && almostExpired) {
      const refreshed = await refreshAccessTokenSingleFlight();
      if (refreshed) accessToken = refreshed;
    }
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiErrorResponseBody>) => {
    // responseType: "blob" → error body is a Blob; parse JSON so getUserFacingError sees message
    const rawData = error.response?.data;
    if (typeof Blob !== "undefined" && rawData instanceof Blob && error.response) {
      const ct = String(error.response.headers?.["content-type"] ?? "").toLowerCase();
      if (ct.includes("json") || ct.includes("text") || !ct) {
        try {
          const text = await rawData.text();
          const parsed = JSON.parse(text) as ApiErrorResponseBody;
          error.response.data = parsed;
        } catch {
          /* leave Blob */
        }
      }
    }

    const original = error.config as RetryConfig | undefined;
    const status = error.response?.status;
    const body = error.response?.data ?? {};
    const requestId = pickRequestIdFromAxiosError(error);
    if (requestId) {
      (error as AxiosError<ApiErrorResponseBody> & { requestId?: string }).requestId = requestId;
    }
    const logRequestIds =
      process.env.NEXT_PUBLIC_API_LOG_REQUEST_IDS === "1" ||
      (typeof window !== "undefined" && process.env.NODE_ENV === "development");
    if (typeof window !== "undefined" && logRequestIds && requestId) {
      console.warn("[api]", {
        requestId,
        status,
        code: body.error,
        message: body.message,
        details: (body as { details?: unknown }).details,
        url: original?.url
      });
    }
    if (typeof window !== "undefined" && isPublicCapabilityPath(window.location.pathname)) {
      return Promise.reject(error);
    }
    if (
      (status === 404 && body.error === "TenantNotFound") ||
      (status === 403 && body.error === "CrossTenantDenied")
    ) {
      const store = useAuthStore.getState();
      store.clearSession();
      redirectToLoginIfBrowser();
      return Promise.reject(error);
    }

    // SESSION_REVOKED: avval refresh (rotation / boshqa tab). Muvaffaqiyatsiz — login.
    if (isSessionRevoked(status, body)) {
      const store = useAuthStore.getState();
      if (original && !original._retry && !isAuthEndpointNoRefresh(original.url)) {
        original._retry = true;
        const refreshed = await refreshAccessTokenSingleFlight();
        if (refreshed) {
          if (original.headers) original.headers.Authorization = `Bearer ${refreshed}`;
          return api(original);
        }
      }
      store.clearSession();
      redirectToLoginIfBrowser("session_ended");
      return Promise.reject(error);
    }

    // Ilova kirish o‘chirilgan yoki ishchi o‘rin yo‘q — deep-link / mid-session ham to‘xtatiladi.
    const accessDeny = loginDenyReasonFromBody(status, body);
    if (accessDeny) {
      const store = useAuthStore.getState();
      store.clearSession();
      redirectToLoginIfBrowser(accessDeny);
      return Promise.reject(error);
    }

    // «Рабочие дни» bo‘yicha dam olish kuni — sessiya saqlanadi, faqat ma’lumot sahifasi ochiq.
    if (status === 403 && body.error === "WORKDAY_OFF") {
      redirectToDayOffIfBrowser();
      return Promise.reject(error);
    }

    // Ruxsat olib tashlangan — menyu/gate darhol yangilansin (polling kutmasdan).
    if (status === 403 && body.error === "ForbiddenPermission") {
      emitMePermissionsRefreshNeeded();
    }

    if (status === 401 && original && !original._retry && !isAuthEndpointNoRefresh(original.url)) {
      original._retry = true;
      const store = useAuthStore.getState();
      const refreshed = await refreshAccessTokenSingleFlight();
      if (!refreshed) {
        store.clearSession();
        redirectToLoginIfBrowser("session_ended");
        return Promise.reject(error);
      }
      original.headers.Authorization = `Bearer ${refreshed}`;
      return api(original);
    }

    if (
      typeof window !== "undefined" &&
      original &&
      !original._transientRetry &&
      isIdempotentHttpMethod(original.method) &&
      error.code !== "ERR_CANCELED" &&
      shouldRetryIdempotentRequestOnce(error)
    ) {
      const ms = backoffMsBeforeTransientRetry(status);
      if (ms > 0) await new Promise((r) => setTimeout(r, ms));
      original._transientRetry = true;
      return api(original);
    }

    // Qayta urinishdan keyin ham 429/502/503/504 — to‘liq ErrorPage
    if (original?._transientRetry && isTransientHttpStatus(status)) {
      const retryAfterRaw =
        error.response?.headers?.["retry-after"] ?? error.response?.headers?.["Retry-After"];
      const retryAfter =
        typeof retryAfterRaw === "string"
          ? retryAfterRaw
          : typeof retryAfterRaw === "number"
            ? String(retryAfterRaw)
            : undefined;
      redirectToSystemErrorIfBrowser(status, {
        retryAfter,
        requestId,
        url: original.url
      });
    }

    return Promise.reject(error);
  }
);

export { baseURL as apiBaseURL };
