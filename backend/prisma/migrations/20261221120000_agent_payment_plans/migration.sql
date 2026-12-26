-- Планы → План оплаты: agent × oy, bitta summa.
CREATE TABLE IF NOT EXISTS "agent_payment_plans" (
  "id" SERIAL PRIMARY KEY,
  "tenant_id" INTEGER NOT NULL,
  "user_id" INTEGER NOT NULL,
  "year" INTEGER NOT NULL,
  "month" INTEGER NOT NULL,
  "amount" DECIMAL(18, 2) NOT NULL DEFAULT 0,
  "comment" TEXT,
  "updated_by" INTEGER,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "agent_payment_plans_unique"
  ON "agent_payment_plans" ("tenant_id", "user_id", "year", "month");

CREATE INDEX IF NOT EXISTS "agent_payment_plans_tenant_id_year_month_idx"
  ON "agent_payment_plans" ("tenant_id", "year", "month");
