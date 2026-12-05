-- 1. Split SM-2 repetitions streak from lifetime correct_count
ALTER TABLE "review"
  ADD COLUMN IF NOT EXISTS "repetitions" INTEGER NOT NULL DEFAULT 0;

UPDATE "review"
SET "repetitions" = "correct_count"
WHERE "repetitions" = 0 AND "correct_count" > 0;

-- 2. Append-only review_log table to preserve streak & daily activity history
CREATE TABLE IF NOT EXISTS "review_log" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "word_id" INTEGER NOT NULL,
  "quality" INTEGER NOT NULL,
  "is_correct" BOOLEAN NOT NULL,
  "reviewed_at" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "review_log_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "review_log"
    ADD CONSTRAINT "review_log_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "review_log"
    ADD CONSTRAINT "review_log_word_id_fkey"
    FOREIGN KEY ("word_id") REFERENCES "word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "review_log_user_id_reviewed_at_idx" ON "review_log"("user_id", "reviewed_at");
CREATE INDEX IF NOT EXISTS "review_log_word_id_reviewed_at_idx" ON "review_log"("word_id", "reviewed_at");
CREATE INDEX IF NOT EXISTS "review_log_reviewed_at_idx" ON "review_log"("reviewed_at");

-- Backfill initial review_log entries from existing review.last_reviewed timestamps (only when empty)
INSERT INTO "review_log" ("user_id", "word_id", "quality", "is_correct", "reviewed_at")
SELECT
  w."owner",
  r."word",
  CASE WHEN r."correct_count" > 0 THEN 4 ELSE 1 END,
  (r."correct_count" > 0),
  r."last_reviewed"
FROM "review" r
INNER JOIN "word" w ON w."id" = r."word"
WHERE r."last_reviewed" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "review_log" LIMIT 1);

-- 3. Performance indexes for hot filter/sort/lookup columns
CREATE INDEX IF NOT EXISTS "user_status_idx" ON "user"("status");
CREATE INDEX IF NOT EXISTS "user_is_active_idx" ON "user"("is_active");
CREATE INDEX IF NOT EXISTS "user_role_idx" ON "user"("role");
CREATE INDEX IF NOT EXISTS "user_email_verification_token_idx" ON "user"("email_verification_token");
CREATE INDEX IF NOT EXISTS "user_reset_password_token_idx" ON "user"("reset_password_token");

CREATE INDEX IF NOT EXISTS "word_owner_createdAt_idx" ON "word"("owner", "createdAt");
CREATE INDEX IF NOT EXISTS "word_moderation_status_idx" ON "word"("moderation_status");
CREATE INDEX IF NOT EXISTS "word_moderation_status_createdAt_idx" ON "word"("moderation_status", "createdAt");
CREATE INDEX IF NOT EXISTS "word_flag_reason_idx" ON "word"("flag_reason");
CREATE INDEX IF NOT EXISTS "word_type_idx" ON "word"("type");

CREATE INDEX IF NOT EXISTS "review_wrong_count_idx" ON "review"("wrong_count");

CREATE INDEX IF NOT EXISTS "refresh_token_expires_at_idx" ON "refresh_token"("expires_at");

CREATE INDEX IF NOT EXISTS "audit_log_target_type_idx" ON "audit_log"("target_type");
CREATE INDEX IF NOT EXISTS "audit_log_target_id_idx" ON "audit_log"("target_id");
