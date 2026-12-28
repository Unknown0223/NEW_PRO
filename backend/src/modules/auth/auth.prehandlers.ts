import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../../config/database";
import { OPERATOR_LIKE_WEB_ROLES } from "../../lib/tenant-user-roles";
import { sendApiError } from "../../lib/api-error";
import { getAppCache, setAppCache } from "../../lib/redis-cache";
import { resolveUserPermissionKeys } from "../access/rbac.service";
import {
  APP_ACCESS_DENIED_MESSAGE,
  isAppAccessEnforcedRole
} from "./app-access.constants";
import {
  getWorkdayAccessStatus,
  isWorkdayGuardExemptPath,
  USER_ROLE_TO_WD_ROLE
} from "../tabel/workday-access";
import {
  WEB_ACCESS_DENIED_MESSAGE,
  isBrowserWebRequest,
  isWebPanelDeniedRole
} from "./web-panel-access";
import { isAccessSidActive } from "./auth.session-sid";

export type AccessJwtUser = {
  sub: string;
  tenantId: number;
  role: string;
  login: string;
  /** Issued since 2026-04 — URL tenant slug source of truth for `/api/:slug/...` */
  tenantSlug?: string;
  /** Qurilma identifikatori (2026-06+). Aniq qurilma sessiyasi tirikligini tekshirish uchun. */
  did?: string;
  /** refresh_tokens.id — sessiya bekor qilinganda access ham yopiladi (2026-11+). */
  sid?: number;
};

const AUTH_STATUS_CACHE_TTL_SEC = 30;

export function getAccessUser(request: FastifyRequest): AccessJwtUser {
  return request.user as AccessJwtUser;
}

/**
 * JWT tekshiruvi + (kerak bo‘lsa) `app_access` kill-switch.
 * Barcha himoyalangan marshrutlar shu preHandler orqali o‘tadi — to‘g‘ridan-to‘g‘ri
 * URL / eski token bilan ham `APP_ACCESS_DENIED` qaytadi.
 */
export async function jwtAccessVerify(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify<AccessJwtUser>();
  } catch {
    /** @fastify/jwt ba’zi holatlarda `statusCode`siz tashlaydi — client 500 ko‘radi; doim 401. */
    return sendApiError(reply, request, 401, "Unauthorized", "Invalid or expired access token");
  }

  const user = getAccessUser(request);
  if (isWebPanelDeniedRole(user.role) && isBrowserWebRequest({
    origin: typeof request.headers.origin === "string" ? request.headers.origin : undefined,
    "user-agent": typeof request.headers["user-agent"] === "string" ? request.headers["user-agent"] : undefined
  })) {
    return sendApiError(reply, request, 403, "WEB_ACCESS_DENIED", WEB_ACCESS_DENIED_MESSAGE);
  }
  if (USER_ROLE_TO_WD_ROLE[user.role] && !isWorkdayGuardExemptPath(request.url ?? "")) {
    const workday = await getWorkdayAccessStatus(user.tenantId, user.role, user.sub).catch(() => null);
    if (workday && !workday.allowed) {
      return sendApiError(reply, request, 403, "WORKDAY_OFF", workday.message ?? undefined, { workday });
    }
  }

  const userId = Number(user.sub);
  if (!Number.isFinite(userId) || userId < 1) {
    return sendApiError(reply, request, 401, "InvalidAccessUser");
  }

  /** Barcha rollar: deaktiv user 15m oynada ham yura olmasin (Redis 30s kesh). */
  const userCacheKey = `auth:user-active:${userId}`;
  type UserActiveCache = {
    is_active: boolean;
    dismissed: boolean;
    app_access: boolean | null;
  };
  let userRow = await getAppCache<UserActiveCache>(userCacheKey);
  // Eski keshda `dismissed` yo‘q — qayta o‘qiymiz (login ochiq qolmasin).
  if (!userRow || typeof userRow.dismissed !== "boolean") {
    const db = await prisma.user.findUnique({
      where: { id: userId },
      select: { app_access: true, is_active: true, dismissed_at: true }
    });
    userRow = {
      is_active: Boolean(db?.is_active),
      dismissed: db?.dismissed_at != null,
      app_access: db?.app_access ?? null
    };
    await setAppCache(userCacheKey, userRow, AUTH_STATUS_CACHE_TTL_SEC).catch(() => undefined);
  }
  if (!userRow.is_active || userRow.dismissed) {
    return sendApiError(reply, request, 403, "APP_ACCESS_DENIED", APP_ACCESS_DENIED_MESSAGE);
  }

  if (typeof user.sid === "number" && user.sid > 0) {
    const sidKey = `auth:sid:${user.sid}`;
    type SidCache = { ok: boolean };
    let sidRow = await getAppCache<SidCache>(sidKey);
    if (!sidRow) {
      const ok = await isAccessSidActive(userId, user.sid);
      sidRow = { ok };
      await setAppCache(sidKey, sidRow, AUTH_STATUS_CACHE_TTL_SEC).catch(() => undefined);
    }
    if (!sidRow.ok) {
      return sendApiError(reply, request, 401, "SESSION_REVOKED", "Session revoked or expired");
    }
  }

  if (isAppAccessEnforcedRole(user.role) && userRow.app_access === false) {
    return sendApiError(reply, request, 403, "APP_ACCESS_DENIED", APP_ACCESS_DENIED_MESSAGE);
  }
}

/**
 * Foydalanuvchi / agent / ekspeditor / supervizor ro‘yxatlarini o‘qish (filtrlar, mijoz tahriri).
 * POST va tahrirlar odatda `admin` / `operator` da qoladi.
 */
export const DIRECTORY_READ_ROLES = [
  "admin",
  ...OPERATOR_LIKE_WEB_ROLES,
  "supervisor",
  "agent",
  "expeditor",
  "cashier"
] as const;

/** JWT allaqachon `jwtAccessVerify` orqali tekshirilgan bo‘lishi kerak. */
export function requireRoles(...allowed: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const role = getAccessUser(request).role;
    if (!role || !allowed.includes(role)) {
      return sendApiError(reply, request, 403, "ForbiddenRole");
    }
  };
}

export function requirePermission(permissionKey: string, opts?: { allowAdminRole?: boolean }) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const user = getAccessUser(request);
    if (opts?.allowAdminRole !== false && user.role === "admin") return;
    const userId = Number(user.sub);
    if (!Number.isInteger(userId) || userId < 1) {
      return sendApiError(reply, request, 401, "InvalidAccessUser");
    }
    const permissionKeys = await resolveUserPermissionKeys(user.tenantId, userId, user.role);
    if (!permissionKeys.has(permissionKey)) {
      return sendApiError(reply, request, 403, "ForbiddenPermission", undefined, { permission: permissionKey });
    }
  };
}

export function requireAnyPermission(permissionKeys: string[], opts?: { allowAdminRole?: boolean }) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const user = getAccessUser(request);
    if (opts?.allowAdminRole !== false && user.role === "admin") return;
    const userId = Number(user.sub);
    if (!Number.isInteger(userId) || userId < 1) {
      return sendApiError(reply, request, 401, "InvalidAccessUser");
    }
    const effective = await resolveUserPermissionKeys(user.tenantId, userId, user.role);
    if (!permissionKeys.some((k) => effective.has(k))) {
      return sendApiError(reply, request, 403, "ForbiddenPermission", undefined, { permissions: permissionKeys });
    }
  };
}
