/**
 * Namangan: barcha SD mijozlarini SalesDoc bilan to‘liq solishtirish.
 * - Excel/eski SD align soft-delete → card_net qayta
 * - stored balans + agent; orphan cancel; expeditor; order/pay agent
 * - order comment (Qarzdorlik 2025 saqlanadi)
 *
 * npx tsx scripts/reconcile-namangan-sd-full.ts [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import {
  buildAgentCodeToUserId,
  planExcelAgentRemaps
} from "./lib/salesdoc-excel-agent-sync.pure";
import {
  buildClientAgentCodeMap,
  mapSdClientBalanceRows,
  NAMANGAN_AGENT_CODE_ALIASES
} from "./lib/salesdoc-branch-balance-sync.pure";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { sdOrderNumber } from "./lib/salesdoc-andijon-dates";
import {
  excelAlignNumberPrefix,
  planConflictingExcelAlignDeletes,
  planOrphanOrderCancels,
  planOrderCommentUpdates,
  sdAlignNumberPrefix
} from "./lib/salesdoc-sd-reconcile.pure";
import { applyNamanganStaffAndAlign } from "./lib/namangan-sd-full-staff";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const BRANCH = "namangan" as const;
const LABEL = "Namangan";
const ORDER_PREFIX = "f2-";
const WH_CODE = "f2-WH";
const DESK_NAME = "Namangan Kassa";
const NOTE = "sd-namangan-full";
const ALIGN = sdAlignNumberPrefix(BRANCH);
const EXCEL_ALIGN = excelAlignNumberPrefix(BRANCH);

function resolveRoot(): string {
  const env = process.env.SALESDOC_PULL_ROOT?.trim();
  if (env && fs.existsSync(path.join(env, BRANCH, "02-tovar", "products.json"))) {
    return path.join(env, BRANCH);
  }
  const direct = path.join("D:/salesdoc-pull", BRANCH);
  if (fs.existsSync(path.join(direct, "02-tovar", "products.json"))) return direct;
  throw new Error(`pull root topilmadi: ${BRANCH}`);
}

async function main() {
  const root = resolveRoot();
  const bal = JSON.parse(
    fs.readFileSync(path.join(root, "06-pul", "client-balances.json"), "utf8")
  ) as { clients?: Array<{ id?: string; balance?: number }> };
  const cli = JSON.parse(
    fs.readFileSync(path.join(root, "03-mijoz", "clients.json"), "utf8")
  ) as { columns?: string[]; rows?: unknown[][] };
  const cols = cli.columns ?? [];
  const agentMap = buildClientAgentCodeMap(
    cli.rows ?? [],
    cols.indexOf("client_id"),
    cols.indexOf("code_agent"),
    NAMANGAN_AGENT_CODE_ALIASES
  );
  const sdRows = mapSdClientBalanceRows(
    bal.clients ?? [],
    agentMap,
    NAMANGAN_AGENT_CODE_ALIASES
  );
  const sdCodes = sdRows.map((r) => r.code);

  process.env.SALESDOC_ORDER_PREFIX = ORDER_PREFIX;
  const data = loadSalesDoc(root, LABEL);
  const sdOrderNums = new Set(data.lines.map((l) => sdOrderNumber(l.orderId)));
  const coverage =
    [...data.lines.map((l) => l.date.slice(0, 10)).filter(Boolean)].sort().at(
      -1
    ) ?? "2026-10-24";

  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: sdCodes },
      merged_into_client_id: null
    },
    select: { id: true, client_code: true, agent_id: true }
  });
  const clientByCode = new Map<
    string,
    Array<{ id: number; agentId: number | null }>
  >();
  for (const c of clients) {
    const code = c.client_code!;
    const list = clientByCode.get(code) ?? [];
    list.push({ id: c.id, agentId: c.agent_id });
    clientByCode.set(code, list);
  }
  const clientIds = clients.map((c) => c.id);

  const excelPays = await prisma.payment.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: clientIds },
      deleted_at: null,
      number: { startsWith: EXCEL_ALIGN }
    },
    select: { id: true, number: true }
  });
  const excelDeleteIds = excelPays
    .filter((p) =>
      planConflictingExcelAlignDeletes([p.number], EXCEL_ALIGN).includes(
        p.number
      )
    )
    .map((p) => p.id);
  const oldSdAlignIds = (
    await prisma.payment.findMany({
      where: {
        tenant_id: TENANT,
        client_id: { in: clientIds },
        deleted_at: null,
        number: { startsWith: ALIGN }
      },
      select: { id: true }
    })
  ).map((p) => p.id);

  if (APPLY && excelDeleteIds.length) {
    await prisma.payment.updateMany({
      where: { tenant_id: TENANT, id: { in: excelDeleteIds } },
      data: {
        deleted_at: new Date(),
        note: `${NOTE}: drop excel-align vs SD`
      }
    });
  }
  if (APPLY && oldSdAlignIds.length) {
    await prisma.payment.updateMany({
      where: { tenant_id: TENANT, id: { in: oldSdAlignIds } },
      data: {
        deleted_at: new Date(),
        note: `${NOTE}: reset SD align before recompute`
      }
    });
  }

  let balUpdated = 0;
  const seenBal = new Set<string>();
  for (const row of sdRows) {
    if (seenBal.has(row.code)) continue;
    seenBal.add(row.code);
    const list = clientByCode.get(row.code);
    if (!list?.length) continue;
    const balDec = new Prisma.Decimal(row.sd.toFixed(2));
    for (const c of list) {
      if (APPLY) {
        await prisma.clientBalance.upsert({
          where: {
            tenant_id_client_id: { tenant_id: TENANT, client_id: c.id }
          },
          create: { tenant_id: TENANT, client_id: c.id, balance: balDec },
          update: { balance: balDec, updated_at: new Date() }
        });
      }
      balUpdated += 1;
    }
  }

  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: {
      id: true,
      code: true,
      name: true,
      role: true,
      branch: true,
      is_active: true
    }
  });
  const agentPlan = planExcelAgentRemaps(
    sdRows.map((r) => ({ code: r.code, agentCode: r.agentCode })),
    clientByCode,
    buildAgentCodeToUserId(users)
  );
  if (APPLY) {
    for (const p of agentPlan) {
      await prisma.client.update({
        where: { id: p.clientId },
        data: { agent_id: p.toAgentId }
      });
    }
  }

  const wh = await prisma.warehouse.findFirst({
    where: { tenant_id: TENANT, code: WH_CODE },
    select: { id: true }
  });
  if (!wh) throw new Error(`warehouse ${WH_CODE} yo‘q`);
  const delivered = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      warehouse_id: wh.id,
      order_type: "order",
      status: "delivered"
    },
    select: {
      id: true,
      number: true,
      client_id: true,
      comment: true,
      agent_id: true,
      expeditor_user_id: true,
      created_at: true
    }
  });
  // Coverage dan keyingi yetkazilganlar pullda yo‘q bo‘lishi mumkin — tegilmaydi
  const deliveredForOrphan = delivered.filter((o) => {
    const day = new Date(o.created_at.getTime() + 5 * 3600_000)
      .toISOString()
      .slice(0, 10);
    return day <= coverage;
  });
  const orphans = planOrphanOrderCancels(
    deliveredForOrphan.map((o) => ({
      id: o.id,
      number: o.number,
      clientId: o.client_id,
      comment: o.comment
    })),
    sdOrderNums
  );
  if (APPLY && orphans.length) {
    await prisma.order.updateMany({
      where: { tenant_id: TENANT, id: { in: orphans.map((o) => o.id) } },
      data: {
        status: "cancelled",
        comment: `${NOTE}: not in sale-lines`
      }
    });
  }

  const sdCommentByNum = new Map<string, string>();
  for (const l of data.lines) {
    const n = sdOrderNumber(l.orderId);
    if (!sdCommentByNum.has(n)) sdCommentByNum.set(n, l.comment || "");
  }
  const commentPlan = planOrderCommentUpdates(
    delivered
      .filter((o) => sdOrderNums.has(o.number))
      .map((o) => ({
        number: o.number,
        saComment: o.comment,
        sdComment: sdCommentByNum.get(o.number) ?? ""
      }))
  );
  if (APPLY) {
    for (const p of commentPlan) {
      await prisma.order.updateMany({
        where: { tenant_id: TENANT, number: p.number, warehouse_id: wh.id },
        data: { comment: p.comment || null }
      });
    }
  }

  const staffStats = await applyNamanganStaffAndAlign({
    tenant: TENANT,
    apply: APPLY,
    note: NOTE,
    alignPrefix: ALIGN,
    deskName: DESK_NAME,
    coverage,
    root,
    label: LABEL,
    data,
    users,
    clients,
    clientByCode,
    clientIds,
    sdRows,
    sdOrderNums,
    delivered,
    agentPlan
  });

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        sd_clients: sdRows.length,
        excel_align_soft_delete: excelDeleteIds.length,
        sd_align_reset: oldSdAlignIds.length,
        balances_upsert: balUpdated,
        agents_remap: agentPlan.length,
        orphans_cancel: orphans.length,
        order_comments: commentPlan.length,
        expeditor_remap: staffStats.expPlan.length,
        order_staff_updated: staffStats.orderStaffUpdated,
        pay_agent_updated: staffStats.payAgentUpdated,
        align_upserts: staffStats.alignPlanLen,
        coverage,
        final_card_net_mismatch: staffStats.finalMis,
        final_stored_card_mismatch: staffStats.storedMis,
        final_agent_mismatch: staffStats.agentMis,
        worst: staffStats.worst,
        orphan_sample: orphans.slice(0, 8).map((o) => o.number),
        exp_sample: staffStats.expPlan.slice(0, 6)
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
