import { Prisma } from "@prisma/client";
import { sheetFromAoa } from "../../lib/excel-aoa";
import { prisma } from "../../config/database";
import { getRedisForApp } from "../../lib/redis-cache";
import { ORDER_STATUSES, ORDER_TYPES } from "../orders/order-status";
import {
  paymentMethodStorageKey,
  priceTypeEntriesFromUnknown,
  priceTypeKey,
  resolveCurrencyEntries,
  resolvePaymentMethodEntries,
  resolvePaymentMethodRefToLabel
} from "../tenant-settings/finance-refs";
import { mergeTerritoryFilterOptions } from "./territory-nodes";
import * as XLSX from "xlsx";
import type { ReportActor } from "./client-sales-2.types";
import { parseClientSales2Query } from "./client-sales-2.parse";
import { CS2_CLIENT_EXPORT_HEADER_LABELS, cs2ClientExportRow } from "./client-sales-2-client-columns.pure";
import { getClientSales2Report } from "./client-sales-2.report";

export async function exportClientSales2Xlsx(
  tenantId: number,
  rawQ: Record<string, string | undefined>,
  actor?: ReportActor
): Promise<{ buffer: Buffer; total: number; truncated: boolean }> {
  const cap = Math.min(10000, Math.max(1, Number.parseInt(rawQ.export_limit ?? "5000", 10) || 5000));
  const f = parseClientSales2Query({ ...rawQ, page: "1", limit: String(cap) });
  const report = await getClientSales2Report(tenantId, f, actor);
  const truncated = report.total > cap;

  const clientsHeaders = [...CS2_CLIENT_EXPORT_HEADER_LABELS];
  const clientsRows = report.clients.map((r) => cs2ClientExportRow(r));

  const agentHeaders = ["Агент", "АКБ", "ОКБ", "% от АКБ", "Кол-во", "Объем", "Сумма"];
  const agentRows = report.agents_summary.map((r) => [
    r.agent_code ? `${r.agent_name} (${r.agent_code})` : r.agent_name,
    r.akb,
    r.okb,
    r.akb_percent,
    Number.parseFloat(r.qty),
    Number.parseFloat(r.volume),
    Number.parseFloat(r.amount)
  ]);

  const wb = XLSX.utils.book_new();
  const wsClients = sheetFromAoa([clientsHeaders, ...clientsRows]);
  wsClients["!cols"] = clientsHeaders.map(() => ({ wch: 18 }));
  XLSX.utils.book_append_sheet(wb, wsClients, "Клиенты");

  const wsAgents = sheetFromAoa([agentHeaders, ...agentRows]);
  wsAgents["!cols"] = agentHeaders.map(() => ({ wch: 16 }));
  XLSX.utils.book_append_sheet(wb, wsAgents, "По агентам");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return { buffer, total: report.total, truncated };
}
