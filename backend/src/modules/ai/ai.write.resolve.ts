/**
 * AI Assistant — yozish amali uchun obyektni aniqlash (resolve → params).
 *
 * Muammo: foydalanuvchi «vazifa ber: omborni tekshir, kimga aziz» deydi.
 * Intent to‘g‘ri, lekin `assignee_user_id` raqami noma’lum. Shu modul o‘qish
 * tool’i orqali ID ni topadi va yozish parametrlariga qo‘shadi.
 *
 * Natija:
 * - `ok`   — bitta mos obyekt topildi, parametr qo‘shildi;
 * - `none` — hech narsa topilmadi (foydalanuvchidan aniqlashtirish);
 * - `many` — bir nechta mos keldi (variantlar ko‘rsatiladi);
 * - `skip` — resolve kerak emas.
 */
import type { FastifyInstance } from "fastify";
import { resolveClient, resolveProduct, resolveStaff } from "./ai.resolve";
import type { ResolvedEntity } from "./ai.resolve";
import type { AiActor, AiParams } from "./ai.types";

export type ResolveKind = "product" | "client" | "staff" | "order";

export type ResolveOutcome =
  | { status: "skip" }
  | { status: "ok"; params: AiParams; name: string }
  | { status: "none"; query: string }
  | { status: "many"; query: string; candidates: ResolvedEntity[] };

/**
 * Tool → parametr kaliti va inson tilidagi nomi.
 * `write.update_employee` uchun xodim `user_id` bo‘lib yoziladi, vazifada esa
 * `assignee_user_id`.
 */
const PARAM_BY_TOOL: Record<string, { key: string; resolve: ResolveKind; label: string }> = {
  "write.create_task": { key: "assignee_user_id", resolve: "staff", label: "Xodim" },
  "write.update_employee": { key: "user_id", resolve: "staff", label: "Xodim" },
  "write.update_access": { key: "user_id", resolve: "staff", label: "Foydalanuvchi" },
  "write.set_price": { key: "product_id", resolve: "product", label: "Mahsulot" },
  "write.update_product": { key: "product_id", resolve: "product", label: "Mahsulot" },
  "write.update_client": { key: "client_id", resolve: "client", label: "Mijoz" }
};

/** Joriy tool uchun ID qaysi parametrga yozilishini aytadi. */
export function resolveParamKey(toolId: string): string | undefined {
  return PARAM_BY_TOOL[toolId]?.key;
}

async function findCandidates(
  app: FastifyInstance,
  actor: AiActor,
  kind: ResolveKind,
  query: string,
  staffKind?: string
): Promise<ResolvedEntity[]> {
  if (kind === "staff") return resolveStaff(app, actor, query, staffKind ?? "agent");
  if (kind === "product") return resolveProduct(app, actor, query);
  if (kind === "client") return resolveClient(app, actor, query);
  return [];
}

/**
 * Yozish parametrlarini to‘ldiradi.
 *
 * @param toolId   yozish tool id (masalan `write.create_task`)
 * @param params   plandan kelgan parametrlar
 * @param resolve  plan.resolve ({kind, query})
 */
export async function resolveWriteParams(input: {
  app: FastifyInstance;
  actor: AiActor;
  toolId: string;
  params: AiParams;
  resolve?: { kind: ResolveKind; query: string };
  staffKind?: string;
}): Promise<ResolveOutcome> {
  const { app, actor, toolId, params, staffKind } = input;
  const spec = PARAM_BY_TOOL[toolId];
  if (!spec) return { status: "skip" };
  const current = params[spec.key];
  if (current !== undefined && current !== null && current !== "") return { status: "skip" };
  const query = (input.resolve?.query ?? "").trim();
  if (!query) return { status: "skip" };

  const candidates = await findCandidates(app, actor, spec.resolve, query, staffKind);
  if (candidates.length === 0) return { status: "none", query };
  if (candidates.length > 1) return { status: "many", query, candidates: candidates.slice(0, 5) };
  const found = candidates[0]!;
  return {
    status: "ok",
    params: {
      ...params,
      [spec.key]: found.id,
      /* Preview va ovozli javob uchun odam o‘qiladigan nom. */
      _resolved_name: found.name,
      [`_${spec.key}_name`]: found.name,
      /* `write.create_task` preview’i shu kalitni o‘qiydi. */
      ...(spec.key === "assignee_user_id" ? { _assignee_name: found.name } : {})
    },
    name: found.name
  };
}

/** Variantlarni ko‘rsatish uchun qatorlar (jadval). */
export function candidateRows(candidates: ResolvedEntity[]): string[][] {
  return candidates.map((item) => {
    const extra = item.extra ?? {};
    const role = extra.role ?? extra.position ?? extra.phone ?? "";
    return [item.name, String(role ?? ""), `#${item.id}`];
  });
}
