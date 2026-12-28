/**
 * Write preview/confirm: plan.resolve orqali ID ni to‘ldirish.
 * Yangi qidiruv API yo‘q — faqat ai.resolve.ts dagi mavjud funksiyalar.
 */
import type { FastifyInstance } from "fastify";
import { pNum, pStr } from "./ai.tool";
import { productPrice, resolveClient, resolveProduct, resolveStaff, type ResolvedEntity } from "./ai.resolve";
import type { AiActor, AiParams } from "./ai.types";

export type WriteResolveHint = { kind: "product" | "client" | "staff" | "order"; query: string };

export type WriteResolveResult =
  | { ok: true; params: AiParams }
  | { ok: false; missing: string[]; lines: string[] };

function hintFromParams(toolId: string, params: AiParams, hint?: WriteResolveHint): WriteResolveHint | undefined {
  if (hint?.query) return hint;
  const search = pStr(params, "search");
  if (!search) return undefined;
  if (toolId === "write.set_price" || toolId === "write.update_product") return { kind: "product", query: search };
  if (toolId === "write.update_client") return { kind: "client", query: search };
  if (toolId === "write.update_employee" || toolId === "write.create_task") return { kind: "staff", query: search };
  return undefined;
}

function alreadyResolved(toolId: string, params: AiParams): boolean {
  if (toolId === "write.set_price" || toolId === "write.update_product") return Boolean(pNum(params, "product_id"));
  if (toolId === "write.update_client") return Boolean(pNum(params, "client_id"));
  if (toolId === "write.update_employee") return Boolean(pNum(params, "user_id"));
  if (toolId === "write.create_task") return Boolean(pNum(params, "assignee_user_id"));
  return true;
}

function pickOne(found: ResolvedEntity[], label: string): WriteResolveResult | ResolvedEntity {
  if (found.length === 1) return found[0]!;
  if (!found.length) return { ok: false, missing: [label], lines: [`${label} topilmadi`] };
  return {
    ok: false,
    missing: [label],
    lines: [`Bir nechta ${label} topildi: ${found.map((item) => item.name).join(", ")}`]
  };
}

export async function applyWriteResolve(
  app: FastifyInstance,
  actor: AiActor,
  toolId: string,
  params: AiParams,
  hint?: WriteResolveHint
): Promise<WriteResolveResult> {
  if (alreadyResolved(toolId, params)) return { ok: true, params };
  const resolve = hintFromParams(toolId, params, hint);
  if (!resolve || resolve.kind === "order") return { ok: true, params };

  if (resolve.kind === "product") {
    const picked = pickOne(await resolveProduct(app, actor, resolve.query), "mahsulot");
    if ("ok" in picked) return picked;
    const next: AiParams = { ...params, product_id: picked.id, _product_name: picked.name };
    if (toolId === "write.set_price") {
      const current = await productPrice(app, actor, picked.id, pStr(params, "price_type") ?? "retail");
      if (current) next._current_price = current;
    }
    return { ok: true, params: next };
  }

  if (resolve.kind === "client") {
    const picked = pickOne(await resolveClient(app, actor, resolve.query), "mijoz");
    if ("ok" in picked) return picked;
    return { ok: true, params: { ...params, client_id: picked.id, _client_name: picked.name } };
  }

  const staffKind = pStr(params, "staffKind") ?? "agent";
  const picked = pickOne(await resolveStaff(app, actor, resolve.query, staffKind), "xodim");
  if ("ok" in picked) return picked;
  if (toolId === "write.create_task") {
    return { ok: true, params: { ...params, assignee_user_id: picked.id, _assignee_name: picked.name } };
  }
  return { ok: true, params: { ...params, user_id: picked.id, _user_name: picked.name } };
}
