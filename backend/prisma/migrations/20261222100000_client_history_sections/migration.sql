-- Tarix bo'limlari: team (agent/ekspeditor/kunlar), territory, category, tip_format, channel,
-- sklad_kassa, dolg, kategoriya_tovara, kredit_limit, tip_tseny, active, tags.
-- Mavjud qatorlar — komanda (team) tarixi.

ALTER TABLE "client_assignment_history" ADD COLUMN "section" VARCHAR(32) NOT NULL DEFAULT 'team';

CREATE INDEX "client_assignment_history_tenant_id_client_id_section_id_idx"
  ON "client_assignment_history"("tenant_id", "client_id", "section", "id");

CREATE INDEX "client_assignment_history_tenant_id_section_created_at_idx"
  ON "client_assignment_history"("tenant_id", "section", "created_at");
