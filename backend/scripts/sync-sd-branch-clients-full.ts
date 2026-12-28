/**
 * Qoqon / Namangan: SD client-balances + agent + beyond cancel + card_net align.
 *
 * npx tsx scripts/sync-sd-branch-clients-full.ts --branch qoqon|namangan [--apply]
 */
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/config/database";
import { loadClientBalanceView } from "../src/modules/client-balances/client-balance-view";
import {
  buildAgentCodeToUserId,
  planExcelAgentRemaps
} from "./lib/salesdoc-excel-agent-sync.pure";
import { planExcelCardNetAlignments } from "./lib/salesdoc-excel-card-net-align.pure";
import {
  buildClientAgentCodeMap,
  mapSdClientBalanceRows,
  NAMANGAN_AGENT_CODE_ALIASES
} from "./lib/salesdoc-branch-balance-sync.pure";
import { loadSalesDoc } from "./lib/salesdoc-andijon-load";
import { sdOrderNumber } from "./lib/salesdoc-andijon-dates";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const BRANCH_ARG = (() => {
  const i = process.argv.indexOf("--branch");
  return i >= 0 ? process.argv[i + 1]?.trim().toLowerCase() : "";
})();

type BranchCfg = {
  folder: string;
  label: string;
  alignPrefix: string;
  noteTag: string;
  /** SA order.number prefiksi (Andijon bo‘sh; Qoqon qq_; Namangan f2-/nm_) */
  orderPrefix: string;
};

const BRANCHES: Record<string, BranchCfg> = {
  qoqon: {
    folder: "qoqon",
    label: "Qoqon",
    alignPrefix: "sd-qoqon-align",
    noteTag: "sd-qoqon-full",
    orderPrefix: "qq_"
  },
  namangan: {
    folder: "namangan",
    label: "Namangan",
    alignPrefix: "sd-namangan-align",
    noteTag: "sd-namangan-full",
    orderPrefix: "f2-"
  }
};

function resolveRoot(folder: string): string {
  const env = process.env.SALESDOC_PULL_ROOT?.trim();
  if (env && fs.existsSync(path.join(env, folder, "02-tovar", "products.json"))) {
    return path.join(env, folder);
  }
  const direct = path.join("D:/salesdoc-pull", folder);
  if (fs.existsSync(path.join(direct, "02-tovar", "products.json"))) return direct;
  throw new Error(`pull root topilmadi: ${folder}`);
}

function loadBranchRows(root: string) {
  const balPath = path.join(root, "06-pul", "client-balances.json");
  const cliPath = path.join(root, "03-mijoz", "clients.json");
  if (!fs.existsSync(balPath)) throw new Error(`missing ${balPath}`);
  if (!fs.existsSync(cliPath)) throw new Error(`missing ${cliPath}`);
  const bal = JSON.parse(fs.readFileSync(balPath, "utf8")) as {
    clients?: Array<{ id?: string; balance?: number }>;
  };
  const cli = JSON.parse(fs.readFileSync(cliPath, "utf8")) as {
    columns?: string[];
    rows?: unknown[][];
  };
  const cols = cli.columns ?? [];
  const ci = cols.indexOf("client_id");
  const ai = cols.indexOf("code_agent");
  if (ci < 0 || ai < 0) throw new Error(`bad clients columns in ${cliPath}`);
  const agentMap = buildClientAgentCodeMap(
    cli.rows ?? [],
    ci,
    ai,
    NAMANGAN_AGENT_CODE_ALIASES
  );
  return mapSdClientBalanceRows(
    bal.clients ?? [],
    agentMap,
    NAMANGAN_AGENT_CODE_ALIASES
  );
}

async function main() {
  const cfg = BRANCHES[BRANCH_ARG ?? ""];
  if (!cfg) {
    throw new Error("--branch qoqon|namangan kerak");
  }
  const root = resolveRoot(cfg.folder);
  const excel = loadBranchRows(root);
  const excelCodes = excel.map((r) => r.code);

  const clients = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: excelCodes },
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

  let balUpdated = 0;
  const seenBalCode = new Set<string>();
  for (const row of excel) {
    if (seenBalCode.has(row.code)) continue;
    seenBalCode.add(row.code);
    const list = clientByCode.get(row.code);
    if (!list?.length) continue;
    const bal = new Prisma.Decimal(row.sd.toFixed(2));
    for (const c of list) {
      if (APPLY) {
        await prisma.clientBalance.upsert({
          where: {
            tenant_id_client_id: { tenant_id: TENANT, client_id: c.id }
          },
          create: { tenant_id: TENANT, client_id: c.id, balance: bal },
          update: { balance: bal, updated_at: new Date() }
        });
      }
      balUpdated += 1;
    }
  }

  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, is_active: true }
  });
  const agentByCode = buildAgentCodeToUserId(users);
  const agentPlan = planExcelAgentRemaps(
    excel.map((r) => ({ code: r.code, agentCode: r.agentCode })),
    clientByCode,
    agentByCode
  );
  let agentMissingCode = 0;
  for (const r of excel) {
    if (r.agentCode && !agentByCode.has(r.agentCode)) agentMissingCode += 1;
  }
  if (APPLY) {
    for (const p of agentPlan) {
      await prisma.client.update({
        where: { id: p.clientId },
        data: { agent_id: p.toAgentId }
      });
    }
  }

  process.env.SALESDOC_ORDER_PREFIX = cfg.orderPrefix;
  const data = loadSalesDoc(root, cfg.label);
  const sdOrderNums = new Set<string>();
  const coverage =
    [...data.lines.map((l) => l.date.slice(0, 10)).filter(Boolean)].sort().at(
      -1
    ) ?? "2026-10-31";
  for (const l of data.lines) {
    if (!excelCodes.includes(l.clientId.slice(0, 32))) continue;
    sdOrderNums.add(sdOrderNumber(l.orderId));
  }

  const clientIds = clients.map((c) => c.id);
  const saOrders = await prisma.order.findMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: clientIds },
      order_type: "order",
      status: "delivered"
    },
    select: {
      id: true,
      number: true,
      client_id: true,
      total_sum: true,
      created_at: true
    }
  });

  const beyondIds: number[] = [];
  const notInSdIds: number[] = [];
  for (const o of saOrders) {
    const localDay = new Date(o.created_at.getTime() + 5 * 3600_000)
      .toISOString()
      .slice(0, 10);
    if (sdOrderNums.has(o.number)) continue;
    if (localDay > coverage) beyondIds.push(o.id);
    else notInSdIds.push(o.id);
  }

  if (APPLY && (beyondIds.length || notInSdIds.length)) {
    await prisma.order.updateMany({
      where: { tenant_id: TENANT, id: { in: [...beyondIds, ...notInSdIds] } },
      data: {
        status: "cancelled",
        comment: `${cfg.noteTag}: not in sale-lines / beyond pull`
      }
    });
  }

  let netMismatch = 0;
  {
    const cardNet = await loadClientBalanceView(1, clientIds, "card_net");
    const beyondDebtByClient = new Map<number, number>();
    for (const o of saOrders) {
      if (!beyondIds.includes(o.id) && !notInSdIds.includes(o.id)) continue;
      beyondDebtByClient.set(
        o.client_id,
        (beyondDebtByClient.get(o.client_id) ?? 0) + Number(o.total_sum)
      );
    }
    for (const c of clients) {
      const ex = excel.find((r) => r.code === c.client_code)?.sd ?? 0;
      const net = Number(cardNet.get(c.id) ?? 0);
      const after =
        Math.round((net + (beyondDebtByClient.get(c.id) ?? 0)) * 100) / 100;
      if (Math.abs(after - ex) >= 1) netMismatch += 1;
    }
  }

  console.log(
    JSON.stringify(
      {
        branch: BRANCH_ARG,
        apply: APPLY,
        rows: excel.length,
        balances_upsert: balUpdated,
        agents_remap: agentPlan.length,
        agents_missing_code: agentMissingCode,
        coverage,
        beyond_cancel: beyondIds.length,
        not_in_sd_cancel: notInSdIds.length,
        estimated_card_net_mismatch_after_cancel: netMismatch,
        agent_samples: agentPlan.slice(0, 8)
      },
      null,
      2
    )
  );

  if (!APPLY) return;

  // Excel zero-out + eski SD align — soft-delete, keyin qayta hisob
  const excelPref = `sd-${BRANCH_ARG}-excel-align`;
  await prisma.payment.updateMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: clientIds },
      deleted_at: null,
      number: { startsWith: excelPref }
    },
    data: {
      deleted_at: new Date(),
      note: `${cfg.noteTag}: drop excel-align vs SD`
    }
  });
  await prisma.payment.updateMany({
    where: {
      tenant_id: TENANT,
      client_id: { in: clientIds },
      deleted_at: null,
      number: { startsWith: cfg.alignPrefix }
    },
    data: {
      deleted_at: new Date(),
      note: `${cfg.noteTag}: reset SD align before recompute`
    }
  });

  const cardNet2 = await loadClientBalanceView(1, clientIds, "card_net");
  const alignPlan = planExcelCardNetAlignments(
    clients.map((c) => ({
      clientId: c.id,
      clientCode: c.client_code!,
      excel: excel.find((r) => r.code === c.client_code)?.sd ?? 0,
      cardNet: Number(cardNet2.get(c.id) ?? 0)
    })),
    cfg.alignPrefix
  );
  const alignAt = new Date(`${coverage}T18:59:00.000Z`);
  for (const a of alignPlan) {
    const existing = await prisma.payment.findFirst({
      where: {
        tenant_id: TENANT,
        number: a.number,
        client_id: a.clientId,
        deleted_at: null
      },
      select: { id: true }
    });
    const data = {
      amount: new Prisma.Decimal(a.amount.toFixed(2)),
      entry_kind: a.entryKind,
      payment_type:
        a.entryKind === "payment" ? "SD выравнивание" : "SD расход",
      note: `${cfg.noteTag}: card_net → SD karta`,
      workflow_status: "confirmed",
      paid_at: alignAt,
      confirmed_at: alignAt,
      source_created_by: `${cfg.label} SD sync`
    };
    if (existing) {
      await prisma.payment.update({ where: { id: existing.id }, data });
    } else {
      await prisma.payment.create({
        data: {
          tenant_id: TENANT,
          client_id: a.clientId,
          number: a.number,
          ...data
        }
      });
    }
  }

  const cardNet3 = await loadClientBalanceView(1, clientIds, "card_net");
  const stored = await loadClientBalanceView(1, clientIds, "stored_card");
  const clientsAfter = await prisma.client.findMany({
    where: { id: { in: clientIds } },
    select: { id: true, client_code: true, agent_id: true }
  });
  const agentByCodeFinal = buildAgentCodeToUserId(
    await prisma.user.findMany({
      where: { tenant_id: TENANT },
      select: { id: true, code: true, is_active: true }
    })
  );
  let finalMis = 0;
  let storedMis = 0;
  let agentMis = 0;
  const worst: Array<Record<string, unknown>> = [];
  for (const c of clientsAfter) {
    const row = excel.find((r) => r.code === c.client_code);
    const ex = row?.sd ?? 0;
    const net = Number(cardNet3.get(c.id) ?? 0);
    const d = Math.round((net - ex) * 100) / 100;
    if (Math.abs(d) >= 1) {
      finalMis += 1;
      if (worst.length < 12) {
        worst.push({ code: c.client_code, sd: ex, card_net: net, delta: d });
      }
    }
    const st = Number(stored.get(c.id) ?? 0);
    if (Math.abs(Math.round((st - ex) * 100) / 100) >= 1) storedMis += 1;
    if (row?.agentCode) {
      const wantId = agentByCodeFinal.get(row.agentCode);
      if (wantId != null && c.agent_id !== wantId) agentMis += 1;
    }
  }
  console.log(
    JSON.stringify(
      {
        align_upserts: alignPlan.length,
        final_card_net_mismatch: finalMis,
        final_stored_card_mismatch: storedMis,
        final_agent_mismatch: agentMis,
        worst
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
