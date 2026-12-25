import { NAV_PERM } from "@/components/dashboard/nav-permission-keys";
export type NavItem = {
  href: string;
  label: string;
  roles?: string[];
  /** Agar berilsa: ushbu permissionlardan kamida bittasi bo‘lsa ham ko‘rinadi (`roles` bilan OR). */
  showIfAnyPermission?: string[];
  disabled?: boolean;
  /**
   * Loyihada hali mavjud bo‘lmagan bo‘lim — sariq, bosib bo‘lmaydigan label.
   * Keyinchalik qo‘shish uchun tayyorlab qo‘yilgan «placeholder».
   */
  placeholder?: boolean;
};

export type NavGroup = { title: string; items: NavItem[] };

/** Dashboard ichki bo'limlari (chap paneldagi ichki menyu) */
export const dashboardHomeNav: { sectionTitle: string; items: NavItem[] } = {
  sectionTitle: "Дашборды",
  items: [
    {
      href: "/dashboard",
      label: "Дашборд",
      showIfAnyPermission: ["dashboard.supervayzer.view", "dashboard.supervayzer"]
    },
    {
      href: "/dashboard/expeditors",
      label: "Доставка заказов",
      showIfAnyPermission: ["dashboard.supervayzer.view", "dashboard.supervayzer"]
    },
    {
      href: "/dashboard/finance",
      label: "Финансы",
      showIfAnyPermission: ["dashboard.finansy.view", "dashboard.finansy", "finance.obzor.view"]
    },
    {
      href: "/dashboard/sales",
      label: "Дашборд продаж",
      showIfAnyPermission: ["dashboard.prodazhi.view", "dashboard.prodazhi"]
    },
    {
      href: "/dashboard/sales-monitoring",
      label: "Мониторинг продаж и планов",
      showIfAnyPermission: ["dashboard.plan_fakt.view", "dashboard.plan_fakt"]
    }
  ]
};

/** Rasm (Lalaku-style) bo‘yicha: ombor */
export const dashboardStockNav: { sectionTitle: string; items: NavItem[] } = {
  sectionTitle: "Склад",
  items: [
    { href: "/stock/warehouses", label: "Склад", showIfAnyPermission: [...NAV_PERM.stockWarehouses] },
    { href: "/stock/blocks", label: "Блок склада", showIfAnyPermission: [...NAV_PERM.stockBlocks] },
    { href: "/stock/balances", label: "Остатки товаров", showIfAnyPermission: [...NAV_PERM.stockBalances] },
    {
      href: "/stock/recommended",
      label: "Остатки товара на складе (рекомендованный запас)",
      showIfAnyPermission: [...NAV_PERM.stockRecommended]
    },
    { href: "/stock/by-date", label: "Остатки на определенную дату", showIfAnyPermission: [...NAV_PERM.stockByDate] },
    { href: "/stock/receipts", label: "Поступление", showIfAnyPermission: [...NAV_PERM.stockReceipts] },
    { href: "/stock/receipts-report", label: "Отчёт по приходам", showIfAnyPermission: [...NAV_PERM.stockReceipts] },
    { href: "/stock/transfers", label: "Перемещение товара", showIfAnyPermission: [...NAV_PERM.stockTransfers] },
    {
      href: "/stock/transfers?scope=branch",
      label: "Перемещение между филиалами",
      showIfAnyPermission: [...NAV_PERM.stockTransfersBranch]
    },
    {
      href: "/stock/correction",
      label: "Корректировка склада",
      roles: ["admin"],
      showIfAnyPermission: [...NAV_PERM.stockCorrection]
    },
    { href: "/stock/material-report", label: "Материальный отчёт", showIfAnyPermission: [...NAV_PERM.stockMaterial] },
    { href: "#", label: "Списание", placeholder: true }
  ]
};

/** Заявки — Lalaku: ДЕЙСТВИЯ + УПРАВЛЕНИЕ ЗАКАЗАМИ */
export const dashboardOrdersNav: {
  sectionTitle: string;
  groups: { title: string; items: NavItem[] }[];
} = {
  sectionTitle: "Заявки",
  groups: [
    {
      title: "ДЕЙСТВИЯ",
      items: [
        { href: "/orders/new?type=order", label: "Создать заказ", showIfAnyPermission: [...NAV_PERM.ordersCreate] },
        {
          href: "/orders/new?type=return",
          label: "Создать возврат с полки",
          showIfAnyPermission: [...NAV_PERM.returnsShelfCreate]
        },
        {
          href: "/orders/new?type=return_by_order",
          label: "Создать возврат с полки по заказу",
          showIfAnyPermission: [...NAV_PERM.returnsByOrderCreate]
        },
        {
          href: "/orders/new?type=exchange",
          label: "Создать обмен",
          showIfAnyPermission: [...NAV_PERM.exchangeCreate]
        }
      ]
    },
    {
      title: "УПРАВЛЕНИЕ ЗАКАЗАМИ",
      items: [
        { href: "/orders", label: "Заявки", showIfAnyPermission: [...NAV_PERM.ordersView] },
        { href: "/orders/refusals", label: "Отказы", showIfAnyPermission: [...NAV_PERM.refusals] },
        { href: "/orders/automation", label: "Автоматизация заявок", showIfAnyPermission: [...NAV_PERM.automation] }
      ]
    }
  ]
};

/** Накладные — alohida modul (rasmdagi panel kabi) */
export const dashboardInvoicesNav: {
  sectionTitle: string;
  items: NavItem[];
} = {
  sectionTitle: "Накладные",
  items: [
    {
      href: "/invoices/assembly",
      label: "Сборочные накладные",
      showIfAnyPermission: [...NAV_PERM.invoicesAssembly]
    },
    {
      href: "/invoices/shipment",
      label: "Отгрузочные накладные",
      showIfAnyPermission: [...NAV_PERM.invoicesShipment]
    },
    {
      href: "/invoices/returns",
      label: "Возвратные накладные",
      showIfAnyPermission: [...NAV_PERM.invoicesReturns]
    }
    // «Списания накладные» (списание долга) — sahifa va API hali yo‘q: soxta band ko‘rsatilmaydi.
    // Sahifa tayyor bo‘lganda shu yerga haqiqiy `href` + `NAV_PERM` bilan qaytariladi.
  ]
};

export function dashboardOrdersNavFlatItems(): NavItem[] {
  return dashboardOrdersNav.groups.flatMap((g) => g.items).filter((i) => !i.disabled && !i.placeholder && i.href !== "#");
}

/**
 * Касса — rasm (Lalaku): guruhlar + ichki havolalar.
 * `disabled: true` — sahifa keyinroq qo‘shiladi (`href` hozircha `#`).
 */
export const dashboardKassaNav: {
  sectionTitle: string;
  groups: { title: string; items: NavItem[] }[];
} = {
  sectionTitle: "Касса",
  groups: [
    {
      title: "РАСЧЕТЫ С КЛИЕНТАМИ",
      items: [
        { href: "/payments", label: "Оплаты клиентов", showIfAnyPermission: [...NAV_PERM.cashPayments] },
        {
          href: "/bank-transfers",
          label: "Перечисления (банк)",
          showIfAnyPermission: [...NAV_PERM.cashBankTransfers]
        },
        {
          href: "/client-expenses",
          label: "Расходы клиента",
          showIfAnyPermission: [...NAV_PERM.cashClientExpenses]
        },
        {
          href: "/initial-client-balances",
          label: "Начальные балансы клиентов",
          showIfAnyPermission: [...NAV_PERM.cashOpeningBalances]
        },
        {
          href: "/client-balances",
          label: "Балансы клиентов (оплата и долги)",
          showIfAnyPermission: [...NAV_PERM.cashClientBalances]
        }
      ]
    },
    {
      title: "ОТЧЁТЫ",
      items: [
        { href: "/reports", label: "Отчёт по приходам", showIfAnyPermission: [...NAV_PERM.cashReports] },
        {
          href: "/reports/cash-flow",
          label: "Движение денежных средств",
          showIfAnyPermission: [...NAV_PERM.cashReports]
        },
        {
          href: "/reports/client-reconciliation",
          label: "Акт сверки",
          showIfAnyPermission: [...NAV_PERM.cashReports]
        },
        {
          href: "/reports/order-debts",
          label: "Долги по заказам",
          showIfAnyPermission: [...NAV_PERM.cashReports]
        }
      ]
    },
    {
      title: "ПРОЧИЕ",
      items: [
        { href: "/settings/cash-desks", label: "Касса", showIfAnyPermission: [...NAV_PERM.cashDesks] },
        { href: "/currency-rates", label: "Курс валют", showIfAnyPermission: [...NAV_PERM.cashCurrency] },
        {
          href: "#",
          label: "Приходы",
          placeholder: true,
          showIfAnyPermission: ["cash.prihody.view"]
        },
        { href: "/expenses", label: "Расходы", showIfAnyPermission: [...NAV_PERM.cashExpenses] },
        {
          href: "/expeditor-payment-requests",
          label: "Заявки на оплату",
          showIfAnyPermission: [...NAV_PERM.cashPaymentRequests]
        },
        {
          href: "#",
          label: "Долги экспедитора",
          placeholder: true,
          showIfAnyPermission: [...NAV_PERM.cashExpeditorDebts]
        }
      ]
    }
  ]
};

export function dashboardKassaNavFlatItems(): NavItem[] {
  return dashboardKassaNav.groups.flatMap((g) => g.items).filter((i) => !i.disabled && i.href !== "#");
}

/**
 * Пользователи — referens UI: КОМАНДА + ПРОЧИЕ.
 * `disabled` / `href: "#"` — sahifa keyinroq qo‘shiladi.
 */
export const dashboardUsersNav: {
  sectionTitle: string;
  groups: { title: string; items: NavItem[] }[];
} = {
  sectionTitle: "Пользователи",
  groups: [
    {
      title: "КОМАНДА",
      items: [
        {
          href: "/settings/spravochnik/agents",
          label: "Агент",
          showIfAnyPermission: [...NAV_PERM.staffAgent]
        },
        {
          href: "/work-slots",
          label: "Рабочее место",
          showIfAnyPermission: [...NAV_PERM.workSlots]
        },
        {
          href: "/settings/spravochnik/expeditors",
          label: "Экспедиторы",
          showIfAnyPermission: [...NAV_PERM.staffExpeditor]
        },
        {
          href: "/settings/expeditor-partners",
          label: "Партнёры экспедиторов",
          showIfAnyPermission: [...NAV_PERM.staffExpeditor]
        },
        {
          href: "/settings/spravochnik/supervisors",
          label: "Супервайзер",
          showIfAnyPermission: [...NAV_PERM.staffSupervisor]
        },
        {
          href: "/settings/spravochnik/skladchik",
          label: "Складчик",
          showIfAnyPermission: [...NAV_PERM.staffSkladchik]
        },
        {
          href: "/settings/spravochnik/collectors",
          label: "Инкассатор",
          showIfAnyPermission: [...NAV_PERM.staffCollector]
        },
        {
          href: "/settings/spravochnik/auditors",
          label: "Аудиторы",
          showIfAnyPermission: [...NAV_PERM.staffAuditor]
        }
      ]
    },
    {
      title: "ПРОЧИЕ",
      items: [
        {
          href: "/settings/spravochnik/operators",
          label: "Сотрудники",
          roles: ["admin"],
          showIfAnyPermission: [...NAV_PERM.staffEmployees]
        },
        { href: "#", label: "Партнёры", placeholder: true },
        {
          href: "/settings/spravochnik/consignment",
          label: "Консигнация",
          showIfAnyPermission: [...NAV_PERM.staffConsignment]
        },
        {
          href: "/staff-transfers",
          label: "Перевод сотрудника",
          showIfAnyPermission: [...NAV_PERM.staffTransfers]
        },
        {
          href: "/settings/staff-transfers",
          label: "Настройки перевода",
          showIfAnyPermission: [...NAV_PERM.staffTransferSettings]
        },
        { href: "/users/tasks", label: "Задачи", showIfAnyPermission: [...NAV_PERM.staffTasks] },
        { href: "/users/task-types", label: "Типы задач", showIfAnyPermission: [...NAV_PERM.staffTaskTypes] }
      ]
    }
  ]
};

export function dashboardUsersNavFlatItems(): NavItem[] {
  return dashboardUsersNav.groups.flatMap((g) => g.items).filter((i) => !i.disabled && i.href !== "#");
}

/** Табель и посещаемость — kunlik nazorat, smenalar, arizalar, analitika va kiosk. */
export const dashboardTabelNav: {
  sectionTitle: string;
  groups: { title: string; items: NavItem[] }[];
} = {
  sectionTitle: "Табель и посещаемость",
  groups: [
    {
      title: "ТАБЕЛЬ И ОТМЕТКИ",
      items: [
        { href: "/tabel/timesheet", label: "Табель посещаемости", showIfAnyPermission: [...NAV_PERM.staffTimesheet] },
        { href: "/tabel/marks", label: "Журнал отметок (Приход / Уход)", showIfAnyPermission: [...NAV_PERM.tabelMarks] },
        { href: "/tabel/problems", label: "Проблемные отметки и нарушения", showIfAnyPermission: [...NAV_PERM.tabelProblems] },
        { href: "/tabel/corrections", label: "Корректировка табеля", showIfAnyPermission: [...NAV_PERM.tabelCorrections] }
      ]
    },
    {
      title: "ГРАФИКИ И СМЕНЫ",
      items: [
        { href: "/tabel/workdays", label: "Рабочие дни и графики", showIfAnyPermission: [...NAV_PERM.staffWorkdays] },
        { href: "/tabel/shifts", label: "Смены и расписание (Часы работы)", showIfAnyPermission: [...NAV_PERM.tabelShifts] },
        { href: "/tabel/agent-norm", label: "Норматив агентов", showIfAnyPermission: [...NAV_PERM.staffTimesheetNorm] }
      ]
    },
    {
      title: "ЗАЯВКИ И КАДРЫ",
      items: [
        { href: "/tabel/absence-requests", label: "Заявки на отпуск и больничный", showIfAnyPermission: [...NAV_PERM.tabelAbsenceRequests] },
        { href: "/tabel/overtime-requests", label: "Сверхурочные и работа в выходной", showIfAnyPermission: [...NAV_PERM.tabelOvertimeRequests] },
        { href: "/tabel/clearance-sheets", label: "Обходные листы (Увольнение)", showIfAnyPermission: [...NAV_PERM.tabelClearanceSheets] }
      ]
    },
    {
      title: "АНАЛИТИКА И УСТРОЙСТВА",
      items: [
        { href: "/tabel/analytics", label: "Статистика посещаемости", showIfAnyPermission: [...NAV_PERM.tabelAnalytics] },
        { href: "/tabel/visits", label: "Статистика посещений", showIfAnyPermission: [...NAV_PERM.tabelVisits] },
        { href: "/tabel/devices", label: "Бригадный киоск", showIfAnyPermission: [...NAV_PERM.tabelDevices] }
      ]
    }
  ]
};

export function dashboardTabelNavFlatItems(): NavItem[] {
  return dashboardTabelNav.groups.flatMap((g) => g.items).filter((i) => !i.disabled && i.href !== "#");
}

/** Зарплата — hisob, avans, kassada berish va sozlamalar bitta bo‘limda. */
export const dashboardPayrollNav: {
  sectionTitle: string;
  groups: { title: string; items: NavItem[] }[];
} = {
  sectionTitle: "Зарплата",
  groups: [
    {
      title: "ПОРЯДОК",
      items: [
        { href: "/settings/payroll/adjustments", label: "1. Надбавки и вычеты", showIfAnyPermission: [...NAV_PERM.staffPayroll] },
        { href: "/users/salary/formulas", label: "2. Формулы", showIfAnyPermission: [...NAV_PERM.staffPayroll] },
        { href: "/users/bonus-and-salary-settings", label: "2б. Настройки бонусов и зарплат", showIfAnyPermission: [...NAV_PERM.staffPayroll] },
        { href: "/users/salary/schemes", label: "2в. Схемы расчёта", showIfAnyPermission: [...NAV_PERM.staffPayroll] },
        { href: "/users/salary/role-salaries", label: "3. Базовые оклады", showIfAnyPermission: [...NAV_PERM.staffPayroll] },
        { href: "/users/salary", label: "4. Зарплата", showIfAnyPermission: [...NAV_PERM.staffPayroll] },
        { href: "/settings/payroll", label: "4б. Параметры модуля", showIfAnyPermission: [...NAV_PERM.staffPayroll] },
        { href: "/users/advances", label: "5. Аванс", showIfAnyPermission: [...NAV_PERM.staffAdvances] },
        { href: "/finance/advances/approval", label: "6. Утверждение авансов", showIfAnyPermission: [...NAV_PERM.financeAdvances] },
        { href: "/finance/cashier-queue", label: "7. Выдача аванса и зарплаты", showIfAnyPermission: [...NAV_PERM.cashPayrollQueue] },
        { href: "/users/salary/compare", label: "8. Сверка с Excel", showIfAnyPermission: [...NAV_PERM.staffPayroll] }
      ]
    }
  ]
};

export function dashboardPayrollNavFlatItems(): NavItem[] {
  return dashboardPayrollNav.groups.flatMap((g) => g.items).filter((i) => !i.disabled && i.href !== "#");
}

/** Клиенты — отдельный модуль в боковой панели */
export const dashboardClientsNav: { sectionTitle: string; items: NavItem[] } = {
  sectionTitle: "Клиенты",
  items: [
    { href: "/clients", label: "Клиенты", showIfAnyPermission: [...NAV_PERM.clients] },
    { href: "/clients/map", label: "Клиенты на карте", showIfAnyPermission: [...NAV_PERM.clientsMap] },
    {
      href: "/clients/visit-planner",
      label: "Назначение визитов на карте",
      showIfAnyPermission: [...NAV_PERM.visitPlanner]
    },
    { href: "/clients/agent-route", label: "Маршрут дня агента", showIfAnyPermission: [...NAV_PERM.agentRoutePlan] },
    { href: "/clients/merge", label: "Объединение клиентов", showIfAnyPermission: [...NAV_PERM.clientsMerge] },
    {
      href: "/clients/assignment-history",
      label: "История изменений клиентов",
      showIfAnyPermission: [...NAV_PERM.clientsAssignmentHistory]
    },
    { href: "/clients/equipment", label: "Оборудования", showIfAnyPermission: [...NAV_PERM.clientsEquipment] },
    {
      href: "/clients/retail-stock",
      label: "Остатки в торговых точках",
      showIfAnyPermission: [...NAV_PERM.clientsRetailStock]
    },
    {
      href: "/reports/tare",
      label: "Отчёт по таре",
      showIfAnyPermission: [...NAV_PERM.reportTare]
    }
  ]
};

/**
 * Поставщики — реестр + (позже) оплаты, балансы, акт сверки.
 */
export const dashboardSuppliersNav: { sectionTitle: string; items: NavItem[] } = {
  sectionTitle: "Поставщики",
  items: [
    { href: "/suppliers", label: "Поставщики", showIfAnyPermission: [...NAV_PERM.suppliers] },
    {
      href: "/suppliers/payments",
      label: "Оплаты поставщикам",
      showIfAnyPermission: [...NAV_PERM.suppliersPayments]
    },
    {
      href: "/suppliers/balances",
      label: "Начальные балансы с поставщиком",
      showIfAnyPermission: [...NAV_PERM.suppliersBalances]
    },
    {
      href: "/suppliers/reconciliation",
      label: "Акт сверки с поставщиком",
      showIfAnyPermission: [...NAV_PERM.suppliersReconciliation]
    },
    { href: "#", label: "План", placeholder: true },
    { href: "#", label: "Баланс за период", placeholder: true }
  ]
};

export function dashboardSuppliersNavFlatItems(): NavItem[] {
  return dashboardSuppliersNav.items.filter((i) => !i.disabled && i.href !== "#");
}

/** Отчёт — rasm bo‘yicha alohida modul (hozircha placeholder sahifalar). */
/** Virtual Pivot — default yoqilgan (Sprint 8 cutover). */
const pivotEngineNavEnabled = true;

export const dashboardReportsNav: { sectionTitle: string; items: NavItem[] } = {
  sectionTitle: "Отчёт",
  items: [
    { href: "/reports/agent-orders", label: "Заказы по агентам", showIfAnyPermission: [...NAV_PERM.reportAgentOrders] },
    { href: "/reports/gps", label: "Отчёт по GPS", showIfAnyPermission: [...NAV_PERM.reportGps] },
    {
      href: "/reports/client-sales",
      label: "Продажи по клиентам",
      showIfAnyPermission: [...NAV_PERM.reportClientSales2]
    },
    {
      href: "/reports/client-sales-2",
      label: "Продажи по клиентам 2",
      showIfAnyPermission: [...NAV_PERM.reportClientSales2]
    },
    {
      href: "/reports/client-sales-3",
      label: "Продажи по клиентам 3",
      showIfAnyPermission: [...NAV_PERM.reportClientSales3]
    },
    {
      href: "/reports/client-sales-4",
      label: "Продажи по клиентам 4",
      showIfAnyPermission: [...NAV_PERM.reportClientSales4]
    },
    { href: "/reports/product-sales", label: "Продажи по товарам", showIfAnyPermission: [...NAV_PERM.reportProductSales] },
    {
      href: "/reports/sales-compare",
      label: "Сравнительный анализ продаж",
      showIfAnyPermission: [...NAV_PERM.reportSalesCompare]
    },
    { href: "/reports/p1", label: "P1 отчёт", showIfAnyPermission: [...NAV_PERM.reportP1] },
    {
      href: "/reports/expeditor-returns",
      label: "Возврат экспедитора",
      showIfAnyPermission: [...NAV_PERM.reportExpeditorReturns]
    },
    {
      href: "/reports/shelf-returns",
      label: "Отчет по возвратам (возврат с полки)",
      showIfAnyPermission: [...NAV_PERM.reportShelfReturns]
    },
    {
      href: "/reports/order-qty",
      label: "Отчет по количеству заказов",
      showIfAnyPermission: [...NAV_PERM.reportOrderQty]
    },
    {
      href: "/reports/sku-3",
      label: "По Sku 3.0",
      showIfAnyPermission: [...NAV_PERM.reportSku3]
    },
    {
      href: "/reports/expeditor-shipments",
      label: "Отгрузки по экспедиторам",
      showIfAnyPermission: [...NAV_PERM.reportExpeditorShipments]
    },
    {
      href: "/reports/excel-export",
      label: "Excel экспорт",
      showIfAnyPermission: [...NAV_PERM.reportExcelExport]
    },
    {
      href: "/reports/inventory",
      label: "По инвентарю",
      showIfAnyPermission: [...NAV_PERM.reportInventory]
    },
    {
      href: "/reports/inventory-dashboard",
      label: "Отчет по инвентарю (Дашборд)",
      showIfAnyPermission: [...NAV_PERM.reportInventory]
    },
    {
      href: "/reports/stock-balances",
      label: "Остатки товаров (Pivot)",
      showIfAnyPermission: [...NAV_PERM.stockBalances]
    },
    {
      href: "/reports/lot-balances",
      label: "Остатки по партиям (Pivot)",
      showIfAnyPermission: [...NAV_PERM.stockBalances]
    },
    {
      href: "/reports/stock-receipts",
      label: "Отчёт по приходам (Pivot)",
      showIfAnyPermission: [...NAV_PERM.stockReceipts]
    },
    {
      href: "/reports/cash-transactions",
      label: "Операции кассы (Pivot)",
      showIfAnyPermission: [...NAV_PERM.cashReports]
    },
    {
      href: "/reports/expenses-pivot",
      label: "Расходы (Pivot)",
      showIfAnyPermission: [...NAV_PERM.cashExpenses]
    },
    {
      href: "/reports/plan-agents",
      label: "План по агентам (Pivot)",
      showIfAnyPermission: [...NAV_PERM.dailyKpi]
    },
    {
      href: "/reports/equipment-pivot",
      label: "Список оборудования (Pivot)",
      showIfAnyPermission: [...NAV_PERM.clientsEquipment]
    },
    {
      href: "/reports/user-access",
      label: "Доступ пользователей (Pivot)",
      showIfAnyPermission: ["access.upravlenie.view"]
    },
    {
      href: "/reports/photo",
      label: "Фотоотчёты",
      showIfAnyPermission: [...NAV_PERM.reportPhoto]
    },
    {
      href: "/reports/tasks",
      label: "Отчёт по задачам",
      showIfAnyPermission: [...NAV_PERM.reportTasks]
    },
    {
      href: "/reports/bonuses",
      label: "По бонусам",
      showIfAnyPermission: [...NAV_PERM.reportBonuses]
    },
    {
      href: "/reports/universal-bonuses",
      label: "Универсальный отчет по бонусам",
      showIfAnyPermission: [...NAV_PERM.reportUniversalBonuses]
    },
    {
      href: "/reports/cumulative-bonus",
      label: "Накопительный бонус",
      showIfAnyPermission: [...NAV_PERM.reportCumulativeBonus]
    },
    { href: "/reports/visits", label: "По визитам", showIfAnyPermission: [...NAV_PERM.reportVisits] },
    {
      href: "/reports/daily-visits",
      label: "По дневному посещению",
      showIfAnyPermission: [...NAV_PERM.reportDailyVisits]
    },
    {
      href: "/reports/staff-attendance",
      label: "Посещения сотрудников (табель)",
      showIfAnyPermission: [...NAV_PERM.reportStaffAttendance]
    },
    { href: "/reports/prices", label: "По ценам", showIfAnyPermission: [...NAV_PERM.reportPrices] },
    {
      href: "/reports/outlet-class",
      label: "Классификация торговых точек",
      showIfAnyPermission: [...NAV_PERM.reportOutletClass]
    },
    {
      href: "/reports/expeditor-visits",
      label: "Визиты экспедиторов",
      showIfAnyPermission: [...NAV_PERM.reportExpeditorVisits]
    },
    {
      href: "/reports/expeditor-share",
      label: "Доли по экспедиторам",
      showIfAnyPermission: [...NAV_PERM.reportExpeditorShare]
    },
    {
      href: "/reports/rfm",
      label: "RFM",
      showIfAnyPermission: [...NAV_PERM.reportRfm]
    },
    {
      href: "/reports/balance-control",
      label: "Контроль балансов",
      showIfAnyPermission: [...NAV_PERM.reportBalanceControl]
    },
    {
      href: "/reports/universal-returns",
      label: "Универсальный отчет по возвратам",
      showIfAnyPermission: [...NAV_PERM.reportUniversalReturns]
    },
    {
      href: "/reports/universal-visits",
      label: "Универсальный отчет по посещениям",
      showIfAnyPermission: [...NAV_PERM.reportUniversalVisits]
    },
    {
      href: "/reports/universal-sales",
      label: "Универсальный отчёт по продажам",
      showIfAnyPermission: [...NAV_PERM.reportUniversalSales]
    },
    {
      href: "/reports/sales-detail",
      label: "Детальный отчёт по продажам (Pivot)",
      showIfAnyPermission: [...NAV_PERM.reportUniversalSales]
    },
    {
      href: "/reports/universal-discounts",
      label: "Универсальный отчет по скидкам",
      showIfAnyPermission: [...NAV_PERM.reportUniversalDiscounts]
    },
    {
      href: "/reports/discount-detail",
      label: "Детальный отчет по скидкам",
      showIfAnyPermission: [...NAV_PERM.reportDiscountDetail]
    },
    { href: "/reports/visits-2", label: "По визитам 2.0", showIfAnyPermission: [...NAV_PERM.reportVisits2] },
    { href: "/reports/visit-totals", label: "Итоги визитов", showIfAnyPermission: [...NAV_PERM.reportVisitTotals] },
    {
      href: "/plans/daily",
      label: "Дневные KPI планы",
      showIfAnyPermission: [...NAV_PERM.dailyKpi]
    },
    {
      href: "/plans/daily/groups",
      label: "KPI по группам",
      showIfAnyPermission: [...NAV_PERM.dailyKpi]
    },
    {
      href: "/reports/builder",
      label: pivotEngineNavEnabled
        ? "Конструктор сводной таблицы"
        : "Конструктор отчетов (WebDataRocks)",
      showIfAnyPermission: [...NAV_PERM.reportBuilder]
    },
    ...(pivotEngineNavEnabled
      ? []
      : []),
    { href: "/reports/settings", label: "Настройки отчетов", showIfAnyPermission: [...NAV_PERM.reports] },
    {
      href: "/reports/tare",
      label: "По тарам",
      showIfAnyPermission: [...NAV_PERM.reportTare]
    },
    {
      href: "/reports/feedback",
      label: "Отчёт обратной связи (бот акт сверки)",
      showIfAnyPermission: [...NAV_PERM.reportFeedback]
    },
    {
      href: "/reports/nr",
      label: "НР отчёты",
      showIfAnyPermission: [...NAV_PERM.reportNr]
    }
  ]
};

export function dashboardReportsNavFlatItems(): NavItem[] {
  return dashboardReportsNav.items.filter((i) => !i.disabled && i.href !== "#");
}

/** Планы — alohida modul (Настройка утверждающих va keyingi reja sahifalari). */
export const dashboardPlansNav: { sectionTitle: string; items: NavItem[] } = {
  sectionTitle: "Планы",
  items: [
    {
      href: "/plans/setup",
      label: "Установка планов",
      showIfAnyPermission: ["plans.ustanovka_planov.view"]
    },
    {
      href: "/plans/payment",
      label: "План оплаты",
      showIfAnyPermission: ["plans.ustanovka_planov.view"]
    },
    {
      href: "/plans/taklifiy-reja",
      label: "Предлагаемый план",
      showIfAnyPermission: ["plans.taklifiy_reja.view"]
    },
    {
      href: "/plans/taklifiy-reja/natijalar",
      label: "Анализ обоснования",
      showIfAnyPermission: ["plans.taklifiy_reja.view"]
    },
    {
      href: "/plans/taklifiy-reja/draft",
      label: "Общий черновик",
      showIfAnyPermission: ["plans.taklifiy_reja.view"]
    },
    {
      href: "/plans/approvers",
      label: "Настройка утверждающих",
      showIfAnyPermission: ["plans.nastroyka_utverzhdayushchih.view"]
    }


  ]
};

export function dashboardPlansNavFlatItems(): NavItem[] {
  return dashboardPlansNav.items.filter((i) => !i.disabled && i.href !== "#");
}

/** Chap panel tartibi — referens UI (yashil sidebar) */
export type PlaceholderIconKey = "plans" | "pivot" | "audit";

export type SidebarLayoutEntry =
  | { kind: "link"; item: NavItem }
  | { kind: "dashboard" }
  | { kind: "clients" }
  | { kind: "orders" }
  | { kind: "invoices" }
  | { kind: "stock" }
  | { kind: "suppliers" }
  | { kind: "reports" }
  | { kind: "kassa" }
  | { kind: "users" }
  | { kind: "tabel" }
  | { kind: "payroll" }
  | { kind: "plans" }
  /** Loyihada hali yo‘q bo‘lim — sariq, bosib bo‘lmaydigan sarlavha (keyin qo‘shamiz). */
  | { kind: "placeholder"; label: string; icon: PlaceholderIconKey };

/**
 * Referens UI tartibi:
 * Дашборды → Заявки → Клиенты → Накладные → Касса → Склад → Поставщики →
 * Планы → Отчёт → Пользователи → Зарплата → Аудит → Доступ → Настройки.
 * «placeholder» bo‘limlar loyihada hali yo‘q — sariq label sifatida ko‘rinadi.
 */
export const dashboardSidebarLayout: SidebarLayoutEntry[] = [
  { kind: "dashboard" },
  { kind: "orders" },
  { kind: "clients" },
  { kind: "invoices" },
  { kind: "kassa" },
  { kind: "stock" },
  { kind: "suppliers" },
  { kind: "plans" },
  { kind: "reports" },
  { kind: "users" },
  { kind: "tabel" },
  { kind: "payroll" },
  {
    kind: "link",
    item: {
      href: "/audit",
      label: "Аудит",
      showIfAnyPermission: [...NAV_PERM.audit]
    }
  },
  {
    kind: "link",
    item: { href: "/suspicious-logins", label: "Подозрительные входы", showIfAnyPermission: [...NAV_PERM.suspiciousLogins] }
  },
  {
    kind: "link",
    item: { href: "/assistant", label: "AI Помощник", showIfAnyPermission: [...NAV_PERM.assistant] }
  },
  { kind: "link", item: { href: "/activity", label: "Активность и история", roles: ["admin"] } },
  {
    kind: "link",
    item: {
      href: "/diagnostics/errors",
      label: "Журнал ошибок",
      roles: ["admin"],
      showIfAnyPermission: ["diagnostics.error_logs.view"]
    }
  },
  {
    kind: "link",
    item: {
      href: "/access",
      label: "Доступ",
      roles: ["admin"],
      showIfAnyPermission: ["access.upravlenie.view"]
    }
  },
  {
    kind: "link",
    item: { href: "/settings", label: "Настройки", showIfAnyPermission: [...NAV_PERM.settings] }
  }
];

/** Mobil menyu — barcha havolalar (ixtiyoriy tartibsiz) */
export function flattenMobileNavItems(): NavItem[] {
  const out: NavItem[] = [];
  const seen = new Set<string>();
  const pushUnique = (item: NavItem) => {
    if (item.disabled || item.href === "#") return;
    const path = item.href.split("?")[0] ?? item.href;
    if (seen.has(path)) return;
    seen.add(path);
    out.push(item);
  };
  for (const e of dashboardSidebarLayout) {
    if (e.kind === "dashboard") {
      for (const item of dashboardHomeNav.items) pushUnique(item);
    } else if (e.kind === "clients") {
      for (const item of dashboardClientsNav.items.filter((i) => !i.disabled && i.href !== "#")) pushUnique(item);
    } else if (e.kind === "link") {
      pushUnique(e.item);
    } else if (e.kind === "orders") {
      for (const item of dashboardOrdersNavFlatItems()) pushUnique(item);
    } else if (e.kind === "invoices") {
      for (const item of dashboardInvoicesNav.items.filter((i) => !i.disabled && i.href !== "#")) pushUnique(item);
    } else if (e.kind === "stock") {
      for (const item of dashboardStockNav.items.filter((i) => !i.disabled && i.href !== "#")) pushUnique(item);
    } else if (e.kind === "suppliers") {
      for (const item of dashboardSuppliersNavFlatItems()) pushUnique(item);
    } else if (e.kind === "reports") {
      for (const item of dashboardReportsNavFlatItems()) pushUnique(item);
    } else if (e.kind === "plans") {
      for (const item of dashboardPlansNavFlatItems()) pushUnique(item);
    } else if (e.kind === "kassa") {
      for (const item of dashboardKassaNavFlatItems()) pushUnique(item);
    } else if (e.kind === "users") {
      for (const item of dashboardUsersNavFlatItems()) pushUnique(item);
    } else if (e.kind === "tabel") {
      for (const item of dashboardTabelNavFlatItems()) pushUnique(item);
    } else if (e.kind === "payroll") {
      for (const item of dashboardPayrollNavFlatItems()) pushUnique(item);
    }
  }
  return out;
}

/** Yon menyu qidiruvi — har bir band o'z bo'limi nomi bilan (menyu tartibida). */
export type NavSearchEntry = { item: NavItem; section: string | null };

export function flattenNavSearchEntries(): NavSearchEntry[] {
  const out: NavSearchEntry[] = [];
  const seen = new Set<string>();
  const push = (section: string | null, items: NavItem[]) => {
    for (const item of items) {
      if (item.disabled || item.placeholder || item.href === "#" || seen.has(item.href)) continue;
      seen.add(item.href);
      out.push({ item, section });
    }
  };
  for (const e of dashboardSidebarLayout) {
    if (e.kind === "dashboard") push(dashboardHomeNav.sectionTitle, dashboardHomeNav.items);
    else if (e.kind === "orders") push(dashboardOrdersNav.sectionTitle, dashboardOrdersNavFlatItems());
    else if (e.kind === "clients") push(dashboardClientsNav.sectionTitle, dashboardClientsNav.items);
    else if (e.kind === "invoices") push(dashboardInvoicesNav.sectionTitle, dashboardInvoicesNav.items);
    else if (e.kind === "kassa") push(dashboardKassaNav.sectionTitle, dashboardKassaNavFlatItems());
    else if (e.kind === "stock") push(dashboardStockNav.sectionTitle, dashboardStockNav.items);
    else if (e.kind === "suppliers") push(dashboardSuppliersNav.sectionTitle, dashboardSuppliersNav.items);
    else if (e.kind === "plans") push(dashboardPlansNav.sectionTitle, dashboardPlansNav.items);
    else if (e.kind === "reports") push(dashboardReportsNav.sectionTitle, dashboardReportsNav.items);
    else if (e.kind === "users") push(dashboardUsersNav.sectionTitle, dashboardUsersNavFlatItems());
    else if (e.kind === "tabel") push(dashboardTabelNav.sectionTitle, dashboardTabelNavFlatItems());
    else if (e.kind === "payroll") push(dashboardPayrollNav.sectionTitle, dashboardPayrollNavFlatItems());
    else if (e.kind === "link") push(null, [e.item]);
  }
  return out;
}

/** Tepa header uchun: joriy yo'lga mos «bo'lim → sahifa» nomi. */
export type PageBreadcrumb = { section: string | null; label: string };

const BREADCRUMB_ENTRIES: Array<{ path: string; section: string | null; label: string }> = (() => {
  const out: Array<{ path: string; section: string | null; label: string }> = [];
  const pathOf = (href: string) => href.split("?")[0] ?? href;
  const push = (section: string | null, items: NavItem[]) => {
    for (const it of items) {
      if (it.href === "#" || it.placeholder) continue;
      const path = pathOf(it.href);
      if (!path || path === "#") continue;
      out.push({ path, section, label: it.label });
    }
  };
  push(dashboardHomeNav.sectionTitle, dashboardHomeNav.items);
  push(dashboardOrdersNav.sectionTitle, dashboardOrdersNavFlatItems());
  push(dashboardClientsNav.sectionTitle, dashboardClientsNav.items);
  push(dashboardInvoicesNav.sectionTitle, dashboardInvoicesNav.items);
  push(dashboardKassaNav.sectionTitle, dashboardKassaNavFlatItems());
  push(dashboardStockNav.sectionTitle, dashboardStockNav.items);
  push(dashboardSuppliersNav.sectionTitle, dashboardSuppliersNav.items);
  push(dashboardReportsNav.sectionTitle, dashboardReportsNav.items);
  push(dashboardPlansNav.sectionTitle, dashboardPlansNav.items);
  push(dashboardUsersNav.sectionTitle, dashboardUsersNavFlatItems());
  push(dashboardTabelNav.sectionTitle, [
    ...dashboardTabelNavFlatItems(),
    { href: "/users/timesheet", label: "Табель посещаемости" },
    { href: "/users/workdays", label: "Рабочие дни и графики" }
  ]);
  push(dashboardPayrollNav.sectionTitle, dashboardPayrollNavFlatItems());
  push(null, [
    { href: "/reports/gps/map", label: "GPS мониторинг", showIfAnyPermission: [...NAV_PERM.gpsMonitoring] },
    { href: "/audit", label: "Аудит" },
    { href: "/suspicious-logins", label: "Подозрительные входы" },
    { href: "/assistant", label: "AI Помощник" },
    { href: "/activity", label: "Активность и история" },
    { href: "/diagnostics/errors", label: "Журнал ошибок" },
    { href: "/access", label: "Доступ" },
    { href: "/settings", label: "Настройки" }
  ]);
  return out;
})();

/** Sidebar active: eng uzun mos `path` g‘olib chiqishi uchun (prefix to‘qnashuvi). */
export const ALL_DASHBOARD_NAV_PATHS: readonly string[] = Object.freeze(
  [...new Set(BREADCRUMB_ENTRIES.map((e) => e.path))]
);
/**
 * Joriy `pathname` uchun eng aniq (eng uzun prefiksli) menyu bandini topadi.
 * Topilmasa `null` — tepa header chap qismi bo'sh qoladi.
 */
export function resolvePageBreadcrumb(pathname: string): PageBreadcrumb | null {
  let best: { section: string | null; label: string; len: number } | null = null;
  for (const e of BREADCRUMB_ENTRIES) {
    if (pathname === e.path || pathname.startsWith(`${e.path}/`)) {
      if (!best || e.path.length > best.len) {
        best = { section: e.section, label: e.label, len: e.path.length };
      }
    }
  }
  return best ? { section: best.section, label: best.label } : null;
}

/** Orqalik: bo‘sh guruh (eski importlar buzilmasin) */
export const dashboardNavGroups: NavGroup[] = [
  {
    title: "Меню",
    items: [
      { href: "/dashboard", label: "Дашборд" },
      { href: "/clients", label: "Клиенты" },
      { href: "/settings", label: "Настройки" }
    ]
  }
];

export function flattenNavItems(groups: NavGroup[]): NavItem[] {
  return groups.flatMap((g) => g.items);
}
