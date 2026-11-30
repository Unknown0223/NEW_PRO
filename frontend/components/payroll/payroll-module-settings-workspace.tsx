"use client";

import { PageShell } from "@/components/dashboard/page-shell";
import { PayrollPageTitle, PayrollRelatedBar } from "@/components/payroll/kit/payroll-kit-layout";
import { PayrollModuleSwitches } from "@/components/payroll/payroll-settings-hub";

/** Modul bayroqlari: enabled / parallel_run / salary_queue — avval hech qayerga mount qilinmagan edi. */
export function PayrollModuleSettingsWorkspace() {
  return (
    <PageShell className="payroll-template space-y-3">
      <PayrollPageTitle
        title="Параметры модуля"
        description="Включение зарплаты, пробный месяц (сверка с Excel) и очередь выдачи через кассира."
      />
      <PayrollRelatedBar current="module" />
      <PayrollModuleSwitches />
    </PageShell>
  );
}
