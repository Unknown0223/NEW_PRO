import type { PermissionSectionDef } from "./permission-model";

/** «Пользователи → Перевод сотрудника»: HR so‘rovi, ierarxiya tasdig‘i va sozlamalar. */
export const STAFF_TRANSFER_PERMISSION_SECTIONS: PermissionSectionDef[] = [
  {
    module: "staff",
    section: "perevody",
    labelRu: "Перевод сотрудника на другую роль",
    actions: ["view", "create", "update", "approve"]
  },
  {
    module: "staff",
    section: "perevody_nastroyki",
    labelRu: "Настройки перевода (переходы, утверждающие, испытательный срок)",
    actions: ["view", "update"]
  }
];
