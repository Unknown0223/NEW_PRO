-- Snapshot: orders / payments / sales_returns → trade_direction_id (balans по направлениям)

ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "trade_direction_id" INTEGER;
ALTER TABLE "client_payments" ADD COLUMN IF NOT EXISTS "trade_direction_id" INTEGER;
ALTER TABLE "sales_returns" ADD COLUMN IF NOT EXISTS "trade_direction_id" INTEGER;

CREATE INDEX IF NOT EXISTS "orders_tenant_id_trade_direction_id_idx"
  ON "orders" ("tenant_id", "trade_direction_id");
CREATE INDEX IF NOT EXISTS "client_payments_tenant_id_trade_direction_id_idx"
  ON "client_payments" ("tenant_id", "trade_direction_id");
CREATE INDEX IF NOT EXISTS "sales_returns_tenant_id_trade_direction_id_idx"
  ON "sales_returns" ("tenant_id", "trade_direction_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_trade_direction_id_fkey'
  ) THEN
    ALTER TABLE "orders"
      ADD CONSTRAINT "orders_trade_direction_id_fkey"
      FOREIGN KEY ("trade_direction_id") REFERENCES "trade_directions"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'client_payments_trade_direction_id_fkey'
  ) THEN
    ALTER TABLE "client_payments"
      ADD CONSTRAINT "client_payments_trade_direction_id_fkey"
      FOREIGN KEY ("trade_direction_id") REFERENCES "trade_directions"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sales_returns_trade_direction_id_fkey'
  ) THEN
    ALTER TABLE "sales_returns"
      ADD CONSTRAINT "sales_returns_trade_direction_id_fkey"
      FOREIGN KEY ("trade_direction_id") REFERENCES "trade_directions"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Backfill: agent yo‘nalishi
UPDATE "orders" o
SET "trade_direction_id" = u."trade_direction_id"
FROM "users" u
WHERE o."trade_direction_id" IS NULL
  AND o."agent_id" IS NOT NULL
  AND u."id" = o."agent_id"
  AND u."trade_direction_id" IS NOT NULL;

UPDATE "orders" o
SET "trade_direction_id" = ws."direction_id"
FROM "work_slots" ws
WHERE o."trade_direction_id" IS NULL
  AND o."work_slot_id" IS NOT NULL
  AND ws."id" = o."work_slot_id"
  AND ws."direction_id" IS NOT NULL;

-- Payments: subquery (PG UPDATE targetni FROM JOIN ON da ishlatmaydi)
UPDATE "client_payments" p
SET "trade_direction_id" = sub.dir_id
FROM (
  SELECT
    p2.id AS payment_id,
    COALESCE(
      la."trade_direction_id",
      o."trade_direction_id",
      oa."trade_direction_id",
      ca."trade_direction_id"
    ) AS dir_id
  FROM "client_payments" p2
  JOIN "clients" c ON c."id" = p2."client_id"
  LEFT JOIN "users" la ON la."id" = p2."ledger_agent_id"
  LEFT JOIN "orders" o ON o."id" = p2."order_id"
  LEFT JOIN "users" oa ON oa."id" = o."agent_id"
  LEFT JOIN "users" ca ON ca."id" = c."agent_id"
) sub
WHERE p."id" = sub.payment_id
  AND p."trade_direction_id" IS NULL
  AND sub.dir_id IS NOT NULL;

UPDATE "sales_returns" r
SET "trade_direction_id" = sub.dir_id
FROM (
  SELECT
    r2.id AS return_id,
    COALESCE(
      o."trade_direction_id",
      oa."trade_direction_id",
      ca."trade_direction_id"
    ) AS dir_id
  FROM "sales_returns" r2
  LEFT JOIN "clients" c ON c."id" = r2."client_id"
  LEFT JOIN "orders" o ON o."id" = r2."order_id"
  LEFT JOIN "users" oa ON oa."id" = o."agent_id"
  LEFT JOIN "users" ca ON ca."id" = c."agent_id"
) sub
WHERE r."id" = sub.return_id
  AND r."trade_direction_id" IS NULL
  AND sub.dir_id IS NOT NULL;
