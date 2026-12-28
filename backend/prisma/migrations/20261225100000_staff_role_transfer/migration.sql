-- Kadr o'tkazish: bevosita rahbar, so'rov, tasdiqlar va rol tarixi.

ALTER TABLE "users" ADD COLUMN "manager_user_id" INTEGER;

ALTER TABLE "users"
  ADD CONSTRAINT "users_manager_user_id_fkey"
  FOREIGN KEY ("manager_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "users_tenant_id_manager_user_id_idx" ON "users"("tenant_id", "manager_user_id");

CREATE TABLE "staff_transfer_requests" (
  "id" SERIAL NOT NULL,
  "tenant_id" INTEGER NOT NULL,
  "user_id" INTEGER NOT NULL,
  "from_role" TEXT NOT NULL,
  "to_role" TEXT NOT NULL,
  "to_slot_id" INTEGER,
  "to_cash_desk_id" INTEGER,
  "to_manager_user_id" INTEGER,
  "effective_date" DATE NOT NULL,
  "approval_mode" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "probation_days" INTEGER NOT NULL DEFAULT 0,
  "chain" JSONB NOT NULL DEFAULT '[]',
  "created_by" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "decided_at" TIMESTAMP(3),
  "applied_at" TIMESTAMP(3),
  "probation_reminded_at" TIMESTAMP(3),
  "probation_ended_notified_at" TIMESTAMP(3),
  CONSTRAINT "staff_transfer_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_transfer_requests_tenant_id_status_idx" ON "staff_transfer_requests"("tenant_id", "status");
CREATE INDEX "staff_transfer_requests_tenant_id_user_id_idx" ON "staff_transfer_requests"("tenant_id", "user_id");

CREATE TABLE "staff_transfer_approvals" (
  "id" SERIAL NOT NULL,
  "tenant_id" INTEGER NOT NULL,
  "request_id" INTEGER NOT NULL,
  "step" INTEGER NOT NULL,
  "approver_user_id" INTEGER NOT NULL,
  "decision" TEXT NOT NULL,
  "comment" TEXT NOT NULL,
  "decided_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "voided_at" TIMESTAMP(3),
  CONSTRAINT "staff_transfer_approvals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_transfer_approvals_tenant_id_request_id_idx" ON "staff_transfer_approvals"("tenant_id", "request_id");
CREATE INDEX "staff_transfer_approvals_tenant_id_approver_user_id_idx" ON "staff_transfer_approvals"("tenant_id", "approver_user_id");

ALTER TABLE "staff_transfer_approvals"
  ADD CONSTRAINT "staff_transfer_approvals_request_id_fkey"
  FOREIGN KEY ("request_id") REFERENCES "staff_transfer_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "staff_role_history" (
  "id" SERIAL NOT NULL,
  "tenant_id" INTEGER NOT NULL,
  "user_id" INTEGER NOT NULL,
  "from_role" TEXT NOT NULL,
  "to_role" TEXT NOT NULL,
  "effective_date" DATE NOT NULL,
  "request_id" INTEGER,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "staff_role_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_role_history_tenant_id_user_id_effective_date_idx"
  ON "staff_role_history"("tenant_id", "user_id", "effective_date");
