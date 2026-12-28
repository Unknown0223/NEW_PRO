-- Mijoz bog'lanishlari tarixi: было → стало, paket, manba; tiklash uchun.

CREATE TABLE "client_assignment_history" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "client_id" INTEGER NOT NULL,
    "batch_id" VARCHAR(64) NOT NULL,
    "source" VARCHAR(32) NOT NULL,
    "actor_user_id" INTEGER,
    "before" JSONB,
    "after" JSONB NOT NULL,
    "removed_agent_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "added_agent_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "approximate" BOOLEAN NOT NULL DEFAULT false,
    "restore_of_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_assignment_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "client_assignment_history_tenant_id_created_at_idx" ON "client_assignment_history"("tenant_id", "created_at");
CREATE INDEX "client_assignment_history_tenant_id_client_id_id_idx" ON "client_assignment_history"("tenant_id", "client_id", "id");
CREATE INDEX "client_assignment_history_tenant_id_batch_id_idx" ON "client_assignment_history"("tenant_id", "batch_id");

-- Eski auditdan taxminiy to'ldirish: audit faqat yuborilgan qiymatni saqlagan, oldingi holat —
-- o'sha mijozning oldingi audit yozuvi. Bunday yozuvlar faqat ko'rsatiladi, tiklanmaydi.
WITH src AS (
  SELECT l.id, l.tenant_id, l.client_id, l.user_id, l.created_at,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
          'slot', (e->>'slot')::int,
          'agent_id', CASE WHEN e->>'agent_id' ~ '^[0-9]{1,9}$' THEN (e->>'agent_id')::int END,
          'expeditor_user_id', CASE WHEN e->>'expeditor_user_id' ~ '^[0-9]{1,9}$' THEN (e->>'expeditor_user_id')::int END,
          'visit_weekdays', COALESCE(CASE WHEN jsonb_typeof(e->'visit_weekdays') = 'array' THEN e->'visit_weekdays' END, '[]'::jsonb),
          'work_slot_id', NULL
        ) ORDER BY (e->>'slot')::int)
      FROM jsonb_array_elements(l.detail->'agent_assignments') e
      WHERE jsonb_typeof(e) = 'object'
        AND e->>'slot' ~ '^[0-9]{1,3}$'
        AND (e->>'agent_id' ~ '^[0-9]{1,9}$' OR e->>'expeditor_user_id' ~ '^[0-9]{1,9}$')
    ), '[]'::jsonb) AS after
  FROM "client_audit_logs" l
  WHERE l.action = 'client.patch' AND jsonb_typeof(l.detail->'agent_assignments') = 'array'
),
chain AS (
  SELECT src.*, LAG(after) OVER (PARTITION BY client_id ORDER BY id) AS before FROM src
)
INSERT INTO "client_assignment_history"
  ("tenant_id", "client_id", "batch_id", "source", "actor_user_id", "before", "after",
   "removed_agent_ids", "added_agent_ids", "approximate", "created_at")
SELECT c.tenant_id, c.client_id,
  'audit:' || COALESCE(c.user_id, 0) || ':' || to_char(date_trunc('minute', c.created_at), 'YYYYMMDDHH24MI'),
  'other', c.user_id, c.before, c.after,
  ARRAY(SELECT (b->>'agent_id')::int FROM jsonb_array_elements(COALESCE(c.before, '[]'::jsonb)) b WHERE b->>'agent_id' IS NOT NULL
        EXCEPT SELECT (a->>'agent_id')::int FROM jsonb_array_elements(c.after) a WHERE a->>'agent_id' IS NOT NULL),
  ARRAY(SELECT (a->>'agent_id')::int FROM jsonb_array_elements(c.after) a WHERE a->>'agent_id' IS NOT NULL
        EXCEPT SELECT (b->>'agent_id')::int FROM jsonb_array_elements(COALESCE(c.before, '[]'::jsonb)) b WHERE b->>'agent_id' IS NOT NULL),  true, c.created_at
FROM chain c
WHERE c.before IS DISTINCT FROM c.after;

-- Ruxsatlar: hech kimga avtomatik berilmaydi (admin cheklovsiz), Доступ da qo'lda.
INSERT INTO "permissions" ("tenant_id", "key", "module", "section", "action", "description", "updated_at")
SELECT t."id", k.key, 'clients', 'Клиенты', k.action, k.description, NOW()
FROM "tenants" t
CROSS JOIN (VALUES
  ('clients.istoriya.view', 'view', 'Клиенты / История изменений клиентов / Просмотр'),
  ('clients.istoriya.restore', 'restore', 'Клиенты / История изменений клиентов / Восстановление привязок')
) AS k(key, action, description)
ON CONFLICT ("tenant_id", "key") DO UPDATE
SET "description" = EXCLUDED."description",
    "section" = EXCLUDED."section",
    "action" = EXCLUDED."action",
    "updated_at" = NOW();
