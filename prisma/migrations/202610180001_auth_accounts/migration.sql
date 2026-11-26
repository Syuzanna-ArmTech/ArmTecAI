BEGIN;
LOCK TABLE "User" IN SHARE ROW EXCLUSIVE MODE;
-- Fail safely if legacy emails collide after normalization. Never merge or delete users.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "User" GROUP BY lower(btrim(email)) HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Resolve normalized email collisions before applying auth migration';
  END IF;
END $$;
UPDATE "User" SET email = lower(btrim(email)) WHERE email <> lower(btrim(email));
ALTER TABLE "User"
  ADD COLUMN "preferredLanguage" TEXT NOT NULL DEFAULT 'hy',
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "termsAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "termsVersion" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD CONSTRAINT "User_email_normalized" CHECK (email = lower(btrim(email))),
  ADD CONSTRAINT "User_preferredLanguage_valid" CHECK ("preferredLanguage" IN ('hy','en','ru'));
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE TABLE "LessonProgress" (
  "userId" UUID NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "lessonId" TEXT NOT NULL,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "answers" JSONB NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("userId", "lessonId")
);
CREATE TABLE "AuthThrottle" (
  "key" TEXT PRIMARY KEY,
  "attempts" INTEGER NOT NULL DEFAULT 1,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "AuthThrottle_expiresAt_idx" ON "AuthThrottle"("expiresAt");
CREATE TABLE "PasswordResetDelivery" (
  id UUID PRIMARY KEY,
  "resetId" UUID NOT NULL UNIQUE REFERENCES "PasswordResetToken"(id) ON DELETE CASCADE,
  locale TEXT NOT NULL,
  "encryptedToken" TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseUntil" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3)
);
CREATE INDEX "PasswordResetDelivery_nextAttemptAt_idx" ON "PasswordResetDelivery"("nextAttemptAt");

COMMIT;
