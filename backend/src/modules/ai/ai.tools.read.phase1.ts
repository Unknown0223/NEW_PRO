/**
 * AI Assistant — Phase 1 o‘qish tool’lari (filial, oylik tabel, ombor harakati).
 * Path’lar mavjud SALEC API; yangi endpoint yo‘q.
 */
import { z } from "zod";
import { dropDummyBranchRows } from "./ai.answer.ux";
import { genericTable, pickRows } from "./ai.format";
import { pStr, qs, type AiToolSpec } from "./ai.tool";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ym = z.string().regex(/^\d{4}-\d{2}$/);

export const READ_TOOLS_PHASE1: AiToolSpec[] = [
  {
    id: "branch.stats",
    kind: "read",
    domain: "dashboard",
    title: "Filial statistikasi",
    description: "Filiallar bo‘yicha kunlik savdo va tashrif KPI",
    method: "GET",
    anyOf: [
      "dashboard.view",
      "dashboard.supervayzer.view",
      "dashboard.supervayzer",
      "dashboard.prodazhi.view",
      "dashboard.plan_fakt.view"
    ],
    schema: z.object({
      date: ymd,
      branch_id: z.coerce.number().int().positive().optional()
    }),
    path: (p) => `/dashboard/dealers-daily${qs({ date: pStr(p, "date") })}`,
    format: (payload, p) => {
      const branchId = pStr(p, "branch_id");
      let rows = dropDummyBranchRows(pickRows(payload));
      if (branchId) {
        rows = rows.filter((row) => {
          const key = String(row.branch_key ?? "");
          const name = String(row.name ?? "");
          return key === branchId || name === branchId;
        });
      }
      return genericTable(
        { rows },
        {
          title: "Filial statistikasi",
          preferred: ["name", "sum", "fact", "visited", "akb", "quantity"],
          maxRows: 50,
          source: "/dashboard/dealers-daily"
        }
      );
    }
  },
  {
    id: "tabel.list",
    kind: "read",
    domain: "staff",
    title: "Oylik tabel",
    description: "Xodimlarning oylik davomat matritsasi",
    method: "GET",
    anyOf: ["staff.tabel.view"],
    schema: z.object({ month: ym, search: z.string().trim().max(120).optional() }),
    path: (p) => `/timesheet${qs({ month: pStr(p, "month") })}`,
    format: (payload) =>
      genericTable(payload, {
        title: "Oylik tabel",
        preferred: ["fio", "role", "branch", "worked_days", "absent_days"],
        maxRows: 50,
        source: "/timesheet"
      })
  },
  {
    id: "inventory.turnover",
    kind: "read",
    domain: "stock",
    title: "Ombor aylanishi",
    description: "Davr bo‘yicha boshlang‘ich qoldiq, kirim, chiqim va yakuniy qoldiq",
    method: "GET",
    anyOf: ["warehouse.materialnyy_otchet.view", "warehouse.ostatki.view", "warehouse.ostatki_tovarov.view"],
    schema: z.object({
      date_from: ymd,
      date_to: ymd,
      limit: z.coerce.number().int().min(1).max(200).optional()
    }),
    path: (p) =>
      `/stock/material-report${qs({
        date_from: pStr(p, "date_from"),
        date_to: pStr(p, "date_to"),
        limit: pStr(p, "limit") ?? 50
      })}`,
    format: (payload) =>
      genericTable(payload, {
        title: "Ombor aylanishi",
        preferred: ["product_name", "beginning_stock", "incoming_receipt", "sale_out", "ending_stock"],
        maxRows: 50,
        source: "/stock/material-report"
      })
  }
];
