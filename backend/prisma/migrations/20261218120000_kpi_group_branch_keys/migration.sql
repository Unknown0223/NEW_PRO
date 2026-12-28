-- KPI guruhi qaysi filiallarga bog‘langani. Bo‘sh massiv — hali filial tanlanmagan.
ALTER TABLE "kpi_groups"
  ADD COLUMN IF NOT EXISTS "branch_keys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
