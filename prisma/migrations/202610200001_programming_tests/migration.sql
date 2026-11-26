-- CreateTable
-- Additive only; preserve all pre-existing records and tables.
CREATE TABLE "ProgrammingQuizLanguage" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "distribution" JSONB NOT NULL DEFAULT '[4,4,2]',

    CONSTRAINT "ProgrammingQuizLanguage_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "ProgrammingQuizTopic" (
    "id" TEXT NOT NULL,
    "languageSlug" TEXT NOT NULL,
    "title" JSONB NOT NULL,
    "lessonPath" TEXT,

    CONSTRAINT "ProgrammingQuizTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgrammingQuizQuestion" (
    "id" TEXT NOT NULL,
    "languageSlug" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "semanticKey" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "correctOptionId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgrammingQuizQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgrammingQuizAttempt" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "languageSlug" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "score" INTEGER,

    CONSTRAINT "ProgrammingQuizAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgrammingQuizItem" (
    "id" UUID NOT NULL,
    "attemptId" UUID NOT NULL,
    "questionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "optionOrder" JSONB NOT NULL,

    CONSTRAINT "ProgrammingQuizItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgrammingQuizAnswer" (
    "itemId" UUID NOT NULL,
    "optionId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgrammingQuizAnswer_pkey" PRIMARY KEY ("itemId")
);

-- CreateTable
CREATE TABLE "ProgrammingQuizExposure" (
    "userId" UUID NOT NULL,
    "questionId" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ProgrammingQuizExposure_pkey" PRIMARY KEY ("userId","questionId")
);

-- CreateIndex
CREATE INDEX "ProgrammingQuizTopic_languageSlug_idx" ON "ProgrammingQuizTopic"("languageSlug");

-- CreateIndex
CREATE INDEX "ProgrammingQuizQuestion_languageSlug_active_verified_diffic_idx" ON "ProgrammingQuizQuestion"("languageSlug", "active", "verified", "difficulty");

-- CreateIndex
CREATE UNIQUE INDEX "ProgrammingQuizQuestion_languageSlug_semanticKey_key" ON "ProgrammingQuizQuestion"("languageSlug", "semanticKey");

-- CreateIndex
CREATE INDEX "ProgrammingQuizAttempt_userId_status_finishedAt_idx" ON "ProgrammingQuizAttempt"("userId", "status", "finishedAt");

-- CreateIndex
CREATE INDEX "ProgrammingQuizAttempt_status_expiresAt_idx" ON "ProgrammingQuizAttempt"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProgrammingQuizItem_attemptId_position_key" ON "ProgrammingQuizItem"("attemptId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ProgrammingQuizItem_attemptId_questionId_key" ON "ProgrammingQuizItem"("attemptId", "questionId");

-- CreateIndex
CREATE INDEX "ProgrammingQuizExposure_userId_lastSeenAt_idx" ON "ProgrammingQuizExposure"("userId", "lastSeenAt");

-- AddForeignKey
ALTER TABLE "ProgrammingQuizTopic" ADD CONSTRAINT "ProgrammingQuizTopic_languageSlug_fkey" FOREIGN KEY ("languageSlug") REFERENCES "ProgrammingQuizLanguage"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizQuestion" ADD CONSTRAINT "ProgrammingQuizQuestion_languageSlug_fkey" FOREIGN KEY ("languageSlug") REFERENCES "ProgrammingQuizLanguage"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizQuestion" ADD CONSTRAINT "ProgrammingQuizQuestion_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "ProgrammingQuizTopic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizAttempt" ADD CONSTRAINT "ProgrammingQuizAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizAttempt" ADD CONSTRAINT "ProgrammingQuizAttempt_languageSlug_fkey" FOREIGN KEY ("languageSlug") REFERENCES "ProgrammingQuizLanguage"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizItem" ADD CONSTRAINT "ProgrammingQuizItem_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "ProgrammingQuizAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizItem" ADD CONSTRAINT "ProgrammingQuizItem_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "ProgrammingQuizQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizAnswer" ADD CONSTRAINT "ProgrammingQuizAnswer_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ProgrammingQuizItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizExposure" ADD CONSTRAINT "ProgrammingQuizExposure_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgrammingQuizExposure" ADD CONSTRAINT "ProgrammingQuizExposure_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "ProgrammingQuizQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "ProgrammingQuizAttempt_one_active_user" ON "ProgrammingQuizAttempt" ("userId") WHERE status = 'ACTIVE';
ALTER TABLE "ProgrammingQuizAttempt" ADD CONSTRAINT "quiz_duration" CHECK ("expiresAt" = "startedAt" + interval '300 seconds');
ALTER TABLE "ProgrammingQuizAttempt" ADD CONSTRAINT "quiz_status" CHECK ((status = 'ACTIVE' AND "finishedAt" IS NULL AND score IS NULL) OR (status = 'FINISHED' AND "finishedAt" IS NOT NULL AND score BETWEEN 0 AND 10));
ALTER TABLE "ProgrammingQuizQuestion" ADD CONSTRAINT "quiz_difficulty" CHECK (difficulty BETWEEN 1 AND 3);
ALTER TABLE "ProgrammingQuizItem" ADD CONSTRAINT "quiz_position" CHECK (position BETWEEN 0 AND 9);
