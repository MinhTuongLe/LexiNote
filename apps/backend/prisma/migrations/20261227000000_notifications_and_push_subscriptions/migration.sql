-- 1. NotificationType enum
DO $$ BEGIN
  CREATE TYPE "NotificationType" AS ENUM ('STUDY_REMINDER', 'STREAK_WARNING', 'ACHIEVEMENT', 'SYSTEM');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. In-app Notification inbox table
CREATE TABLE IF NOT EXISTS "notification" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "type" "NotificationType" NOT NULL DEFAULT 'STUDY_REMINDER',
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "action_url" TEXT,
  "metadata" JSON,
  "is_read" BOOLEAN NOT NULL DEFAULT false,
  "read_at" BIGINT,
  "created_at" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "notification"
    ADD CONSTRAINT "notification_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "notification_user_id_is_read_created_at_idx" ON "notification"("user_id", "is_read", "created_at");
CREATE INDEX IF NOT EXISTS "notification_user_id_created_at_idx" ON "notification"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "notification_user_id_type_created_at_idx" ON "notification"("user_id", "type", "created_at");

-- 3. Web Push (VAPID) subscription table
CREATE TABLE IF NOT EXISTS "push_subscription" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "endpoint" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "device_label" TEXT,
  "user_agent" TEXT,
  "last_used_at" BIGINT,
  "created_at" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "push_subscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "push_subscription_endpoint_key" ON "push_subscription"("endpoint");
CREATE INDEX IF NOT EXISTS "push_subscription_user_id_idx" ON "push_subscription"("user_id");
CREATE INDEX IF NOT EXISTS "push_subscription_user_id_created_at_idx" ON "push_subscription"("user_id", "created_at");

DO $$ BEGIN
  ALTER TABLE "push_subscription"
    ADD CONSTRAINT "push_subscription_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 4. Keep Supabase public schema RLS hardening consistent for newly created tables
ALTER TABLE public."notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."push_subscription" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public."notification" FROM PUBLIC;
REVOKE ALL ON TABLE public."push_subscription" FROM PUBLIC;

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE public."notification" FROM %I', role_name);
      EXECUTE format('REVOKE ALL ON TABLE public."push_subscription" FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
