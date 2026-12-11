import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import type { ClientBalanceListResponse } from "./client-balances.types";
import {
  aggregateBalancesByDirection,
  type DirectionBalanceAggInput
} from "./client-balances.directions.pure";
import {
  compareNumForSort,
  moneySortValueFromPaymentAmounts,
  paymentAmountsNetMinusUnpaid,
  readSortDir
} from "./client-balances.payments.util";
import { loadClientBalanceView } from "./client-balance-view";
import { loadDebtSplitByClient, loadWorkplaceAgentByClient } from "./client-debt-by-agent";
import type { ClientBalancesReportContext } from "./client-balances.report.context";

type ClientLedgerLite = {
  id: number;
  agent_id: number | null;
};

/**
 * «По направлениям»: mijozlarni workplace agent `trade_direction_id` bo‘yicha guruhlash.
 * Snapshot order/payment ustunlari keyinchalik to‘liqroq kesim beradi; 1-bosqich — agent direction.
 */
export async function listClientBalancesByDirection(
  ctx: ClientBalancesReportContext,
  allClientsLedger: ClientLedgerLite[],
  sprLabels: string[],
  payNormAllClients: Map<number, Map<string, Prisma.Decimal>>,
  unpaidByClientMethod: Map<number, Map<string, Prisma.Decimal>>
): Promise<ClientBalanceListResponse> {
  const { tenantId, q, page, limit } = ctx;
  const ids = allClientsLedger.map((c) => c.id);
  const fallbackAgentByClient = new Map<number, number | null>(
    allClientsLedger.map((c) => [c.id, c.agent_id ?? null])
  );
  const workplaceByClient =
    ids.length > 0
      ? await loadWorkplaceAgentByClient(tenantId, ids, fallbackAgentByClient)
      : new Map<number, number | null>();

  const [debtSplits, cardNetByClient] = await Promise.all([
    ids.length > 0
      ? loadDebtSplitByClient(tenantId, ids, workplaceByClient)
      : Promise.resolve(new Map()),
    ids.length > 0
      ? loadClientBalanceView(tenantId, ids, "card_net")
      : Promise.resolve(new Map())
  ]);

  const agentIds = [
    ...new Set(
      [...workplaceByClient.values(), ...fallbackAgentByClient.values()].filter(
        (id): id is number => id != null && Number.isFinite(id) && id > 0
      )
    )
  ];
  const agents =
    agentIds.length === 0
      ? []
      : await prisma.user.findMany({
          where: { tenant_id: tenantId, id: { in: agentIds } },
          select: {
            id: true,
            trade_direction_id: true,
            trade_direction_row: { select: { id: true, name: true } }
          }
        });
  const agentDir = new Map(
    agents.map((a) => [
      a.id,
      {
        trade_direction_id: a.trade_direction_id ?? null,
        direction_name: a.trade_direction_row?.name?.trim() || "Без направления"
      }
    ])
  );

  const inputs: DirectionBalanceAggInput[] = [];
  for (const c of allClientsLedger) {
    const aid = workplaceByClient.get(c.id) ?? c.agent_id ?? null;
    const dir =
      aid != null
        ? (agentDir.get(aid) ?? {
            trade_direction_id: null,
            direction_name: "Без направления"
          })
        : { trade_direction_id: null, direction_name: "Без направления" };
    const bal = cardNetByClient.get(c.id) ?? new Prisma.Decimal(0);
    const split = debtSplits.get(c.id);
    const payAgg = payNormAllClients.get(c.id) ?? new Map();
    const unpaidAgg = unpaidByClientMethod.get(c.id) ?? new Map();
    const payment_amounts = paymentAmountsNetMinusUnpaid(sprLabels, payAgg, unpaidAgg, bal);
    inputs.push({
      trade_direction_id: dir.trade_direction_id,
      direction_name: dir.direction_name,
      balance: bal.toString(),
      legacy_debt: (split?.legacy_debt ?? new Prisma.Decimal(0)).toString(),
      current_debt: (split?.current_debt ?? new Prisma.Decimal(0)).toString(),
      payment_amounts
    });
  }

  const pompi = await prisma.tradeDirection.findFirst({
    where: {
      tenant_id: tenantId,
      is_active: true,
      name: { equals: "POMPI", mode: "insensitive" }
    },
    select: { id: true, name: true }
  });
  const directionRows = aggregateBalancesByDirection(
    inputs,
    pompi ? { id: pompi.id, name: pompi.name.trim() || "POMPI" } : null
  );
  const sortBy = q.sort_by?.trim() ?? "";
  const sortDir = readSortDir(q);
  if (sortBy === "balance") {
    directionRows.sort((a, b) =>
      compareNumForSort(Number(a.balance), Number(b.balance), sortDir)
    );
  } else if (sortBy === "clients_count") {
    directionRows.sort((a, b) => compareNumForSort(a.clients_count, b.clients_count, sortDir));
  } else if (sortBy === "direction_name") {
    directionRows.sort(
      (a, b) => a.direction_name.localeCompare(b.direction_name, "ru") * sortDir
    );
  } else if (sortBy.startsWith("pay:")) {
    directionRows.sort((a, b) =>
      compareNumForSort(
        moneySortValueFromPaymentAmounts(a.payment_amounts, sortBy, sprLabels),
        moneySortValueFromPaymentAmounts(b.payment_amounts, sortBy, sprLabels),
        sortDir
      )
    );
  } else {
    directionRows.sort((a, b) => new Prisma.Decimal(a.balance).cmp(new Prisma.Decimal(b.balance)));
  }

  const total = directionRows.length;
  const slice = directionRows.slice((page - 1) * limit, page * limit);
  let sumBalance = new Prisma.Decimal(0);
  const payByLabel = new Map<string, Prisma.Decimal>();
  for (const r of directionRows) {
    sumBalance = sumBalance.add(r.balance);
    for (const p of r.payment_amounts) {
      payByLabel.set(p.label, (payByLabel.get(p.label) ?? new Prisma.Decimal(0)).add(p.amount));
    }
  }

  return {
    view: "directions",
    data: slice,
    total,
    page,
    limit,
    summary: {
      balance: sumBalance.toString(),
      payment_by_type: sprLabels.map((label) => ({
        label,
        amount: (payByLabel.get(label) ?? new Prisma.Decimal(0)).toFixed(2)
      }))
    }
  };
}
