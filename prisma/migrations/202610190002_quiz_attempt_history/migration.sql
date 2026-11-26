ALTER TABLE "LearningLesson" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1;
CREATE TABLE "LearningQuizAttempt" (
 "id" UUID NOT NULL,"userId" UUID NOT NULL,"lessonId" UUID NOT NULL,"revision" INTEGER NOT NULL,"answers" JSONB NOT NULL,"correct" INTEGER NOT NULL,"total" INTEGER NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "LearningQuizAttempt_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "LearningQuizAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "LearningQuizAttempt_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "LearningLesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "LearningQuizAttempt_userId_lessonId_createdAt_idx" ON "LearningQuizAttempt"("userId","lessonId","createdAt");
