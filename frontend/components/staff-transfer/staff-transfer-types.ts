export type Transition = { from: string; to: string };

export type TransferSettings = {
  allowed_transitions: Transition[];
  approver_roles: string[];
  approver_user_ids: number[];
  probation_days_by_role: Record<string, number>;
};

export type ChainStep = { step: number; user_id: number; name: string };

export type Approval = {
  id: number;
  step: number;
  approver_user_id: number;
  decision: string;
  comment: string;
  decided_at: string;
  voided_at: string | null;
};

export type TransferRequest = {
  id: number;
  user_id: number;
  user_name: string;
  from_role: string;
  to_role: string;
  effective_date: string;
  approval_mode: "all" | "any";
  reason: string;
  status: "pending" | "approved" | "returned" | "cancelled" | "applied";
  probation_days: number;
  created_by_name: string;
  chain: ChainStep[];
  approvals: Approval[];
};

export type TransferPreview = {
  access: { added: string[]; removed: string[] };
  current_slot: { slot_code: string; label: string | null } | null;
  target_slot: { slot_code: string; label: string | null } | null;
  cash_desk: { name: string } | null;
  open_orders: number;
  team_count: number;
  debt_clients: number;
  debt_amount: number;
  web_login_required?: boolean;
  web_password_required?: boolean;
  probation_days: number;
  chain: ChainStep[];
  warnings: string[];
};

export const STATUS_RU: Record<TransferRequest["status"], string> = {
  pending: "На согласовании",
  approved: "Утверждён",
  returned: "Возвращён",
  cancelled: "Отменён",
  applied: "Вступил в силу"
};

export const WARNING_RU: Record<string, string> = {
  NO_MANAGER: "У сотрудника не указан непосредственный руководитель",
  EMPTY_CHAIN: "В цепочке нет утверждающих — проверьте руководителей и настройки",
  TRANSITION_NOT_ALLOWED: "Такой переход не разрешён в настройках",
  SLOT_REQUIRED: "Выберите рабочее место новой роли",
  CASH_DESK_REQUIRED: "Для кассира выберите кассу",
  SLOT_OCCUPIED: "Выбранное рабочее место занято",
  SLOT_TYPE_MISMATCH: "Тип рабочего места не совпадает с новой ролью",
  OPEN_ORDERS: "Есть незакрытые заказы",
  CLIENT_DEBT: "У клиентов сотрудника есть задолженность",
  HAS_TEAM: "У сотрудника есть подчинённые — после перевода команду нужно переназначить",
  WEB_LOGIN_REQUIRED: "Для входа в панель укажите логин",
  WEB_PASSWORD_REQUIRED: "Для входа в панель задайте новый пароль"
};

/** Backend xato kodlari — foydalanuvchiga tushunarli matn. */
export const ERROR_RU: Record<string, string> = {
  TransitionNotAllowed: "Такой переход не разрешён в настройках",
  NoManager: "У сотрудника не указан руководитель",
  EmptyApprovalChain: "Нет утверждающих в цепочке руководителей",
  OpenRequestExists: "У сотрудника уже есть открытая заявка",
  SlotOccupied: "Рабочее место занято или зарезервировано",
  BadSlot: "Выберите рабочее место новой роли",
  CashDeskRequired: "Для кассира выберите кассу",
  AdminTargetForbidden: "Роль администратора через заявку не выдаётся",
  CommentRequired: "Комментарий обязателен",
  NOT_YOUR_TURN: "Сейчас очередь другого утверждающего",
  NOT_IN_CHAIN: "Вы не входите в цепочку утверждающих",
  ALREADY_DECIDED: "Вы уже приняли решение",
  NOT_PENDING: "Заявка уже не на согласовании",
  HrCannotApprove: "HR не может быть утверждающим",
  RequestNotReturned: "Повторно отправить можно только возвращённую заявку",
  WebLoginRequired: "Укажите логин для входа в панель",
  WebPasswordRequired: "Задайте пароль для входа в панель",
  LoginTaken: "Такой логин уже занят",
  ManagerRequired: "Укажите непосредственного руководителя"
};
