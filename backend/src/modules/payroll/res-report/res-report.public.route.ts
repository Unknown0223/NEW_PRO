import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../../../config/database";
import { sendApiError } from "../../../lib/api-error";
import { attachmentContentDisposition } from "../../../lib/content-disposition";
import { asRecord } from "../../tenant-settings/tenant-settings.shared";
import { loadResReportData } from "./res-report.loader";
import { resShareSigningSecret } from "./res-report.settings";
import { RES_SETTINGS_KEY, normalizeResTelegramSettings } from "./res-report.settings.pure";
import { verifyResShareToken, type ResShareTokenPayload } from "./res-report.share.pure";
import type { ResTelegramSettingsStored } from "./res-report.types";
import { buildResReportView } from "./res-report.view";
import { generateResReportForTenant } from "./res-report.xlsx";

type VerifiedShare = {
  payload: ResShareTokenPayload;
  stored: ResTelegramSettingsStored;
  expiresAt: string;
};

function setPrivateNoIndexHeaders(reply: FastifyReply): void {
  reply
    .header("Cache-Control", "no-store, private")
    .header("X-Robots-Tag", "noindex, nofollow, noarchive")
    .header("Referrer-Policy", "no-referrer");
}

function parseOptBool(raw: unknown): boolean | undefined {
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  return undefined;
}

async function resolveVerifiedShare(
  req: FastifyRequest,
  reply: FastifyReply,
  rawTokenIn: string
): Promise<VerifiedShare | null> {
  setPrivateNoIndexHeaders(reply);
  const rawToken = rawTokenIn.trim();
  const checked = verifyResShareToken(rawToken, resShareSigningSecret());
  if (!checked.ok) {
    if (checked.reason === "expired") {
      sendApiError(reply, req, 410, "ShareTokenExpired", "Срок действия ссылки на отчёт истёк.");
    } else {
      sendApiError(reply, req, 401, "InvalidShareToken", "Ссылка на отчёт недействительна.");
    }
    return null;
  }

  const { payload } = checked;
  const tenant = await prisma.tenant.findUnique({
    where: { id: payload.t },
    select: { id: true, is_active: true, settings: true }
  });
  if (!tenant || !tenant.is_active) {
    sendApiError(reply, req, 404, "TenantNotFound", "Компания не найдена или отключена.");
    return null;
  }

  const root = asRecord(tenant.settings);
  const stored = normalizeResTelegramSettings(root[RES_SETTINGS_KEY]);
  if (!stored.includeWebLink) {
    sendApiError(reply, req, 403, "ShareDisabled", "Веб-доступ по ссылкам из Telegram отключён администратором.");
    return null;
  }
  if (stored.shareTokenVersion !== payload.v) {
    sendApiError(reply, req, 410, "ShareTokenRevoked", "Ссылка была отозвана администратором. Откройте свежий отчёт в Telegram.");
    return null;
  }

  return {
    payload,
    stored,
    expiresAt: new Date(payload.exp * 1000).toISOString()
  };
}

/**
 * Ochiq (HMAC-imzolangan token bilan himoyalangan) РЕС hisobot endpointlari.
 * Token qat'iy bitta tenant + oy/sana bilan cheklangan, muddatli va `shareTokenVersion` orqali bekor qilinadi.
 */
/** `:token` nuqtani kesadi. HMAC token `v1.<body>.<sig>` qolgan yo‘l `*` orqali olinadi. */
function publicShareParts(req: FastifyRequest): { token: string; action: string } | null {
  const rest = decodeURIComponent(String((req.params as { "*"?: string })["*"] ?? "")).trim();
  const slash = rest.lastIndexOf("/");
  if (slash <= 0) return null;
  const token = rest.slice(0, slash);
  const action = rest.slice(slash + 1);
  if (!token || (action !== "view" && action !== "download")) return null;
  return { token, action };
}

export async function registerPayrollResReportPublicRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/api/public/res-report/*",
    { config: { rateLimit: { max: 60, timeWindow: 60_000 } } },
    async (req, reply) => {
      const parts = publicShareParts(req);
      if (!parts) return sendApiError(reply, req, 404, "NotFound", "Not found");
      const share = await resolveVerifiedShare(req, reply, parts.token);
      if (!share) return;
      const q = (req.query ?? {}) as Record<string, unknown>;
      if (parts.action === "download") {
        const includeHelperSheets = parseOptBool(q.include_helpers) ?? share.payload.ih === 1;
        const { buffer, filename } = await generateResReportForTenant(share.payload.t, {
          year: share.payload.y,
          month: share.payload.m,
          reportDateYmd: share.payload.d,
          sheetNameMode: share.stored.sheetNameMode,
          includeVacantSlots: share.payload.iv === 1,
          includeHelperSheets
        });
        return reply
          .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
          .header("Content-Disposition", attachmentContentDisposition(filename))
          .send(buffer);
      }
      const includeVacantSlots = parseOptBool(q.include_vacant) ?? share.payload.iv === 1;
      const data = await loadResReportData(share.payload.t, {
        year: share.payload.y,
        month: share.payload.m,
        reportDateYmd: share.payload.d,
        sheetNameMode: share.stored.sheetNameMode,
        includeVacantSlots,
        includeHelperSheets: false
      });
      return reply.send({
        data: {
          ...buildResReportView(data),
          includeVacantSlots,
          shareExpiresAt: share.expiresAt
        }
      });
    }
  );
}
