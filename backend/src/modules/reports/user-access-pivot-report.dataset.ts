/**
 * Ruling: AccessLog journal (modul «Доступ»); yangi event-store yo‘q.
 */
import { deriveAccessHistoryActionTypeLabel } from "../access/access-history-labels";
import { listAccessHistory, listAccessHistoryActionTypes } from "../access/history.service";
import { accessEntityTypeLabel } from "./pivot-display-labels.pure";

export const USER_ACCESS_PIVOT_DATASET_CAP = 5000;

export const USER_ACCESS_PIVOT_FIELDS = [
  { id: "id", label: "ИД", dataType: "number" as const },
  { id: "created_at", label: "ДАТА", dataType: "date" as const },
  { id: "operation_label", label: "ОПЕРАЦИЯ", dataType: "string" as const },
  { id: "action_type_label", label: "ТИП ДЕЙСТВИЯ", dataType: "string" as const },
  { id: "action_type", label: "КОД ДЕЙСТВИЯ", dataType: "string" as const },
  { id: "entity_type", label: "СУЩНОСТЬ", dataType: "string" as const },
  { id: "entity_id", label: "ИД СУЩНОСТИ", dataType: "string" as const },
  { id: "actor_display", label: "ИСПОЛНИТЕЛЬ", dataType: "string" as const },
  { id: "target_display", label: "ПОЛЬЗОВАТЕЛЬ", dataType: "string" as const },
  { id: "ip_address", label: "IP", dataType: "string" as const },
  { id: "device", label: "УСТРОЙСТВО", dataType: "string" as const }
];

export type UserAccessPivotQuery = {
  from?: string;
  to?: string;
  action_type?: string;
  search?: string;
};

export async function getUserAccessPivotDataset(
  tenantId: number,
  q: UserAccessPivotQuery,
  visibleUserIds?: number[]
) {
  const result = await listAccessHistory(tenantId, {
    page: 1,
    limit: USER_ACCESS_PIVOT_DATASET_CAP,
    from: q.from,
    to: q.to,
    action_type: q.action_type,
    search: q.search,
    visible_user_ids: visibleUserIds
  });
  const truncated = result.total > result.data.length;
  const rows = result.data.map((r) => ({
    id: r.id,
    created_at: r.created_at,
    operation_label: r.operation_label,
    action_type_label: r.action_type_label,
    action_type: r.action_type,
    entity_type: accessEntityTypeLabel(r.entity_type),
    entity_id: r.entity_id,
    actor_display: r.actor_display,
    target_display: r.target_display,
    ip_address: r.ip_address ?? "",
    device: r.device ?? ""
  }));
  return {
    fields: USER_ACCESS_PIVOT_FIELDS,
    rows,
    total: result.total,
    truncated,
    ruling:
      "Grain: mavjud AccessLog (modul «Доступ»). Alohida event-store yaratilmaydi."
  };
}

export async function getUserAccessPivotFilterOptions(tenantId: number) {
  const action_types = await listAccessHistoryActionTypes(tenantId, 80);
  return {
    action_types: action_types.map((a) => ({
      value: a.action_type,
      label: deriveAccessHistoryActionTypeLabel({
        action_type: a.action_type,
        entity_type: "",
        entity_id: "",
        old_value: null,
        new_value: null
      })
    }))
  };
}