-- Qayta yuborish, veb login/parol, ishga qabul/bo'shatish, oylik segmenti.

ALTER TABLE "staff_transfer_requests" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "staff_transfer_requests" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'transfer';
ALTER TABLE "staff_transfer_requests" ADD COLUMN "hire_name" TEXT;
ALTER TABLE "staff_transfer_requests" ADD COLUMN "hire_login" TEXT;
ALTER TABLE "staff_transfer_requests" ADD COLUMN "hire_password_hash" TEXT;
ALTER TABLE "staff_transfer_requests" ADD COLUMN "web_login" TEXT;
ALTER TABLE "staff_transfer_requests" ADD COLUMN "web_password_hash" TEXT;

ALTER TABLE "payroll_records" ADD COLUMN "segment" INTEGER NOT NULL DEFAULT 0;
DROP INDEX IF EXISTS "payroll_records_tenant_id_user_id_year_month_key";
CREATE UNIQUE INDEX "payroll_records_tenant_id_user_id_year_month_segment_key"
  ON "payroll_records"("tenant_id", "user_id", "year", "month", "segment");
