-- AI suhbatlari, sevimli so'rovlar, kvota so'rovlari va shaxsiy limitlar.
CREATE TABLE "ai_conversations" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "title" VARCHAR(120) NOT NULL DEFAULT 'Yangi suhbat',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_messages" (
    "id" SERIAL NOT NULL,
    "conversation_id" INTEGER NOT NULL,
    "role" VARCHAR(16) NOT NULL,
    "text" TEXT NOT NULL,
    "answer_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_favorites" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "question" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_favorites_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_quota_requests" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "current_limit" INTEGER NOT NULL,
    "requested_limit" INTEGER NOT NULL,
    "note" VARCHAR(300),
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "decided_by" INTEGER,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_quota_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_user_limits" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "limit" INTEGER NOT NULL,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_user_limits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ai_conversations_tenant_id_user_id_updated_at_idx" ON "ai_conversations"("tenant_id", "user_id", "updated_at" DESC);
CREATE INDEX "ai_conversations_tenant_id_deleted_at_idx" ON "ai_conversations"("tenant_id", "deleted_at");
CREATE INDEX "ai_messages_conversation_id_created_at_idx" ON "ai_messages"("conversation_id", "created_at");
CREATE UNIQUE INDEX "ai_favorites_tenant_id_user_id_question_key" ON "ai_favorites"("tenant_id", "user_id", "question");
CREATE INDEX "ai_favorites_tenant_id_user_id_created_at_idx" ON "ai_favorites"("tenant_id", "user_id", "created_at" DESC);
CREATE INDEX "ai_quota_requests_tenant_id_status_created_at_idx" ON "ai_quota_requests"("tenant_id", "status", "created_at" DESC);
CREATE INDEX "ai_quota_requests_tenant_id_user_id_idx" ON "ai_quota_requests"("tenant_id", "user_id");
CREATE UNIQUE INDEX "ai_user_limits_tenant_id_user_id_kind_key" ON "ai_user_limits"("tenant_id", "user_id", "kind");

ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
