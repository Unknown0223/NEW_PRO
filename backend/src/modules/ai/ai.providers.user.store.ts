/** Foydalanuvchining shaxsiy AI provayderlari (BYOAI) — `user.ui_preferences.ai_personal_providers`. */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import {
  emptyAiAssistantSettings,
  markProviderFailure,
  markProviderSuccess,
  mergeProvidersPatch,
  parseAiAssistantSettings,
  type ProviderPatchInput
} from "./ai.providers.pure";
import type { AiAssistantSettingsStored, AiProviderStored } from "./ai.providers.types";

const USER_PREF_KEY = "ai_personal_providers";

function asObj(value: unknown): Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function parseFromPrefs(prefs: unknown): AiAssistantSettingsStored {
  const root = asObj(prefs);
  return parseAiAssistantSettings({ ai_assistant: root[USER_PREF_KEY] });
}

export async function loadUserAiSettings(
  tenantId: number,
  userId: number | null | undefined
): Promise<AiAssistantSettingsStored> {
  if (!userId || userId < 1) return emptyAiAssistantSettings();
  try {
    const row = await prisma.user.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { ui_preferences: true }
    });
    if (!row) return emptyAiAssistantSettings();
    return parseFromPrefs(row.ui_preferences);
  } catch {
    return emptyAiAssistantSettings();
  }
}

export async function saveUserAiSettings(
  tenantId: number,
  userId: number,
  patch: { enabled?: boolean; providers?: ProviderPatchInput[] }
): Promise<AiAssistantSettingsStored> {
  const row = await prisma.user.findFirst({
    where: { id: userId, tenant_id: tenantId },
    select: { ui_preferences: true }
  });
  const root = asObj(row?.ui_preferences);
  const prev = parseFromPrefs(root);
  const saved = mergeProvidersPatch(prev, patch);
  const nextPrefs = { ...root, [USER_PREF_KEY]: saved };
  await prisma.user.updateMany({
    where: { id: userId, tenant_id: tenantId },
    data: { ui_preferences: nextPrefs as unknown as Prisma.InputJsonValue }
  });
  return saved;
}

export async function updateUserProviderHealth(
  tenantId: number,
  userId: number | null | undefined,
  providerId: string,
  result: { ok: true } | { ok: false; error: string }
): Promise<void> {
  if (!userId || userId < 1 || providerId === "__env__") return;
  try {
    const row = await prisma.user.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { ui_preferences: true }
    });
    if (!row) return;
    const root = asObj(row.ui_preferences);
    const prev = parseFromPrefs(root);
    if (!prev.providers.some((p) => p.id === providerId)) return;
    const providers: AiProviderStored[] = prev.providers.map((p) => {
      if (p.id !== providerId) return p;
      return result.ok ? markProviderSuccess(p) : markProviderFailure(p, result.error);
    });
    const nextPrefs = { ...root, [USER_PREF_KEY]: { ...prev, providers } };
    await prisma.user.updateMany({
      where: { id: userId, tenant_id: tenantId },
      data: { ui_preferences: nextPrefs as unknown as Prisma.InputJsonValue }
    });
  } catch {
    /* health yangilanmasa asosiy oqim to‘xtamaydi */
  }
}
