-- Baseline migration for core LexiNote tables created prior to 20261003000000_phase4_5_6

DO $$ BEGIN
  CREATE TYPE "Role" AS ENUM ('MEMBER', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ModerationStatus" AS ENUM ('APPROVED', 'PENDING', 'REJECTED', 'NEEDS_EDIT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ModerationFlagReason" AS ENUM ('MISSING_EXAMPLE', 'SHORT_MEANING', 'FLAGGED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "GameType" AS ENUM ('MATCH_GAME');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "user" (
  "id" SERIAL NOT NULL,
  "email" TEXT NOT NULL,
  "password" TEXT NOT NULL,
  "full_name" TEXT NOT NULL,
  "avatar" TEXT DEFAULT '🐰',
  "role" "Role" NOT NULL DEFAULT 'MEMBER',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "reset_password_token" TEXT,
  "reset_password_expires" BIGINT,
  "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
  "email_verification_token" TEXT,
  "email_verification_expires" BIGINT,
  "createdAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  "updatedAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  "settings" JSON DEFAULT '{}',
  "status" TEXT NOT NULL DEFAULT 'active',
  "ban_reason" TEXT,
  CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_email_key" ON "user"("email");

CREATE TABLE IF NOT EXISTS "word" (
  "id" SERIAL NOT NULL,
  "word" TEXT NOT NULL,
  "meaning_vi" TEXT NOT NULL,
  "example" TEXT,
  "type" TEXT NOT NULL DEFAULT 'noun',
  "phonetic" TEXT,
  "audio_url" TEXT,
  "owner" INTEGER NOT NULL,
  "moderation_status" "ModerationStatus" NOT NULL DEFAULT 'APPROVED',
  "flag_reason" "ModerationFlagReason",
  "reject_reason" TEXT,
  "createdAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  "updatedAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "word_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "word_word_owner_key" ON "word"("word", "owner");
CREATE INDEX IF NOT EXISTS "word_owner_idx" ON "word"("owner");

CREATE TABLE IF NOT EXISTS "wordrelation" (
  "id" SERIAL NOT NULL,
  "word" INTEGER NOT NULL,
  "type" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "createdAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  "updatedAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "wordrelation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "wordrelation_word_idx" ON "wordrelation"("word");

CREATE TABLE IF NOT EXISTS "review" (
  "id" SERIAL NOT NULL,
  "word" INTEGER NOT NULL,
  "interval" INTEGER NOT NULL DEFAULT 0,
  "ease_factor" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  "correct_count" INTEGER NOT NULL DEFAULT 0,
  "wrong_count" INTEGER NOT NULL DEFAULT 0,
  "last_reviewed" BIGINT,
  "next_review" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  "createdAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  "updatedAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "review_word_key" ON "review"("word");
CREATE INDEX IF NOT EXISTS "review_next_review_idx" ON "review"("next_review");

CREATE TABLE IF NOT EXISTS "archive" (
  "id" SERIAL NOT NULL,
  "createdAt" BIGINT,
  "fromModel" TEXT,
  "originalRecord" JSON,
  "originalRecordId" JSON,
  CONSTRAINT "archive_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "refresh_token" (
  "id" SERIAL NOT NULL,
  "hashed_token" TEXT NOT NULL,
  "user_id" INTEGER NOT NULL,
  "user_agent" TEXT,
  "ip_address" TEXT,
  "expires_at" BIGINT NOT NULL,
  "createdAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "refresh_token_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "refresh_token_user_id_idx" ON "refresh_token"("user_id");
CREATE INDEX IF NOT EXISTS "refresh_token_hashed_token_idx" ON "refresh_token"("hashed_token");

CREATE TABLE IF NOT EXISTS "achievement_unlock" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "achievement_id" TEXT NOT NULL,
  "unlocked_at" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "achievement_unlock_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "achievement_unlock_user_id_achievement_id_key" ON "achievement_unlock"("user_id", "achievement_id");
CREATE INDEX IF NOT EXISTS "achievement_unlock_user_id_idx" ON "achievement_unlock"("user_id");

CREATE TABLE IF NOT EXISTS "game_session" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "game_type" "GameType" NOT NULL DEFAULT 'MATCH_GAME',
  "score" INTEGER NOT NULL,
  "time_spent_seconds" INTEGER NOT NULL,
  "word_ids" JSON NOT NULL,
  "created_at" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "game_session_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "game_session_game_type_created_at_idx" ON "game_session"("game_type", "created_at");
CREATE INDEX IF NOT EXISTS "game_session_user_id_game_type_score_idx" ON "game_session"("user_id", "game_type", "score");

CREATE TABLE IF NOT EXISTS "audit_log" (
  "id" SERIAL NOT NULL,
  "actor_id" INTEGER,
  "actor_email" TEXT,
  "action" TEXT NOT NULL,
  "target_type" TEXT NOT NULL,
  "target_id" TEXT,
  "details" JSON,
  "ip_address" TEXT,
  "createdAt" BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000),
  CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "audit_log_actor_id_idx" ON "audit_log"("actor_id");
CREATE INDEX IF NOT EXISTS "audit_log_action_idx" ON "audit_log"("action");
CREATE INDEX IF NOT EXISTS "audit_log_createdAt_idx" ON "audit_log"("createdAt");

DO $$ BEGIN
  ALTER TABLE "word" ADD CONSTRAINT "word_owner_fkey" FOREIGN KEY ("owner") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "wordrelation" ADD CONSTRAINT "wordrelation_word_fkey" FOREIGN KEY ("word") REFERENCES "word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "review" ADD CONSTRAINT "review_word_fkey" FOREIGN KEY ("word") REFERENCES "word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "refresh_token" ADD CONSTRAINT "refresh_token_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "achievement_unlock" ADD CONSTRAINT "achievement_unlock_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "game_session" ADD CONSTRAINT "game_session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
