import { prisma } from "../../../config/database";
import { env } from "../../../config/env";
import { appendTenantAuditEvent, AuditEntityType } from "../../../lib/tenant-audit";
import { withLockedTenantSettings } from "../../tenant-settings/tenant-settings.atomic";
import { asRecord } from "../../tenant-settings/tenant-settings.shared";
import { loadTimezoneFromSettingsJson } from "../../tenant-settings/tenant-timezone";
import {
  RES_SETTINGS_KEY,
  mergeResTelegramSettings,
  normalizeResTelegramSettings,
  toResTelegramSettingsDto
} from "./res-report.settings.pure";
import { normalizeHttpOrigin } from "./res-report.share.pure";
import type {
  ResTelegramSettingsDto,
  ResTelegramSettingsPatch,
  ResTelegramSettingsStored
} from "./res-report.types";

export function fallbackBotToken(): string {
  return (env.TG_APP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || "").trim();
}

export function fallbackChatId(): string {
  return (process.env.RES_REPORT_TG_CHAT_ID || "").trim();
}

export function fallbackPublicWebUrl(): string {
  return (
    normalizeHttpOrigin(process.env.PUBLIC_APP_URL) ||
    normalizeHttpOrigin(env.TG_APP_PUBLIC_URL) ||
    normalizeHttpOrigin(process.env.NEXT_PUBLIC_APP_URL)
  );
}

export function fallbackPublicApiUrl(): string {
  return (
    normalizeHttpOrigin(process.env.RES_REPORT_PUBLIC_API_URL) ||
    normalizeHttpOrigin(env.TG_APP_PUBLIC_URL)
  );
}

export function resolveResPublicOrigins(
  stored: ResTelegramSettingsStored,
  originHint?: string
): { appOrigin: string; apiOrigin: string } {
  const appOrigin =
    normalizeHttpOrigin(stored.publicWebUrl) ||
    fallbackPublicWebUrl() ||
    normalizeHttpOrigin(originHint) ||
    "https://salesarena.sale";
  return { appOrigin, apiOrigin: fallbackPublicApiUrl() };
}

export function resShareSigningSecret(): string {
  const custom = (process.env.RES_REPORT_SHARE_SECRET || "").trim();
  return custom.length >= 16 ? custom : env.JWT_ACCESS_SECRET;
}

export function effectiveBotToken(stored: ResTelegramSettingsStored): string {
  return stored.botToken.trim() || fallbackBotToken();
}

export function effectiveChatId(stored: ResTelegramSettingsStored, override?: string): string {
  return (override ?? "").trim() || stored.chatId.trim() || fallbackChatId();
}

export async function getResTelegramSettingsRaw(
  tenantId: number
): Promise<{ stored: ResTelegramSettingsStored; timezone: string }> {
  const row = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { settings: true } });
  const root = asRecord(row?.settings);
  return {
    stored: normalizeResTelegramSettings(root[RES_SETTINGS_KEY]),
    timezone: loadTimezoneFromSettingsJson(root)
  };
}

export async function getResTelegramSettings(tenantId: number): Promise<ResTelegramSettingsDto> {
  const { stored, timezone } = await getResTelegramSettingsRaw(tenantId);
  return toResTelegramSettingsDto(stored, {
    hasFallbackBotToken: fallbackBotToken().length > 0,
    hasFallbackChatId: fallbackChatId().length > 0,
    hasFallbackPublicUrl: fallbackPublicWebUrl().length > 0,
    timezone
  });
}

export async function updateResTelegramSettings(
  tenantId: number,
  patch: ResTelegramSettingsPatch,
  actorUserId: number | null
): Promise<ResTelegramSettingsDto> {
  await withLockedTenantSettings(tenantId, (current) => {
    const prev = normalizeResTelegramSettings(current[RES_SETTINGS_KEY]);
    const next = mergeResTelegramSettings(prev, patch);
    return { ...current, [RES_SETTINGS_KEY]: next };
  });
  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: AuditEntityType.payroll,
    entityId: RES_SETTINGS_KEY,
    action: "payroll.res_report.settings.update",
    payload: {
      enabled: patch.enabled,
      chatId: patch.chatId,
      messageThreadId: patch.messageThreadId,
      sendHour: patch.sendHour,
      sendMinute: patch.sendMinute,
      skipSunday: patch.skipSunday,
      sheetNameMode: patch.sheetNameMode,
      dateMode: patch.dateMode,
      includeVacantSlots: patch.includeVacantSlots,
      includeHelperSheets: patch.includeHelperSheets,
      botTokenChanged: Boolean(patch.botToken?.trim() || patch.clearBotToken)
    }
  });
  return getResTelegramSettings(tenantId);
}

export async function revokeResShareLinks(
  tenantId: number,
  actorUserId: number | null
): Promise<ResTelegramSettingsDto> {
  let nextVersion = 2;
  await withLockedTenantSettings(tenantId, (current) => {
    const prev = normalizeResTelegramSettings(current[RES_SETTINGS_KEY]);
    nextVersion = prev.shareTokenVersion + 1;
    return { ...current, [RES_SETTINGS_KEY]: { ...prev, shareTokenVersion: nextVersion } };
  });
  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: AuditEntityType.payroll,
    entityId: RES_SETTINGS_KEY,
    action: "payroll.res_report.share_links.revoke",
    payload: { shareTokenVersion: nextVersion }
  });
  return getResTelegramSettings(tenantId);
}

export async function recordResSendOutcome(
  tenantId: number,
  outcome: { sentDateYmd?: string; messageId?: number | null; error?: string | null }
): Promise<void> {
  await withLockedTenantSettings(tenantId, (current) => {
    const prev = normalizeResTelegramSettings(current[RES_SETTINGS_KEY]);
    const next: ResTelegramSettingsStored = {
      ...prev,
      ...(outcome.sentDateYmd ? { lastSentDate: outcome.sentDateYmd } : {}),
      ...(outcome.sentDateYmd || outcome.messageId != null ? { lastSentAt: new Date().toISOString() } : {}),
      ...(outcome.messageId !== undefined ? { lastMessageId: outcome.messageId } : {}),
      lastError: outcome.error ?? null
    };
    return { ...current, [RES_SETTINGS_KEY]: next };
  });
}

export async function listTenantsForResCron(): Promise<
  Array<{ tenantId: number; stored: ResTelegramSettingsStored; timezone: string }>
> {
  const rows = await prisma.tenant.findMany({ where: { is_active: true }, select: { id: true, settings: true } });
  const out: Array<{ tenantId: number; stored: ResTelegramSettingsStored; timezone: string }> = [];
  for (const r of rows) {
    const root = asRecord(r.settings);
    const stored = normalizeResTelegramSettings(root[RES_SETTINGS_KEY]);
    if (!stored.enabled) continue;
    out.push({ tenantId: r.id, stored, timezone: loadTimezoneFromSettingsJson(root) });
  }
  return out;
}
