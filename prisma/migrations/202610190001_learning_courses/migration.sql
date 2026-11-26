ALTER TABLE "Course" ADD COLUMN "metadata" JSONB NOT NULL DEFAULT '{}';
CREATE TYPE "AssignmentKind" AS ENUM ('CODE','TEXT','DESIGN');
CREATE TYPE "ReviewStatus" AS ENUM ('SUBMITTED','REVISION','APPROVED');
CREATE TABLE "LearningLesson" (
 "id" UUID NOT NULL, "courseId" UUID NOT NULL, "slug" TEXT NOT NULL, "sortOrder" INTEGER NOT NULL,
 "estimatedMinutes" INTEGER NOT NULL, "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT', "content" JSONB NOT NULL,
 CONSTRAINT "LearningLesson_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "LearningLesson_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "LearningLesson_courseId_slug_key" ON "LearningLesson"("courseId","slug");
CREATE INDEX "LearningLesson_courseId_status_sortOrder_idx" ON "LearningLesson"("courseId","status","sortOrder");
CREATE TABLE "LearningQuestion" (
 "id" UUID NOT NULL, "lessonId" UUID NOT NULL, "sortOrder" INTEGER NOT NULL,
 "prompt" JSONB NOT NULL,"options" JSONB NOT NULL,"correctOption" INTEGER NOT NULL,"explanation" JSONB NOT NULL,
 CONSTRAINT "LearningQuestion_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "LearningQuestion_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "LearningLesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "LearningQuestion_correctOption_check" CHECK ("correctOption" >= 0 AND "correctOption" < jsonb_array_length("options"->'hy'))
);
CREATE UNIQUE INDEX "LearningQuestion_lessonId_sortOrder_key" ON "LearningQuestion"("lessonId","sortOrder");
CREATE TABLE "LearningAssignment" (
 "id" UUID NOT NULL,"lessonId" UUID NOT NULL,"kind" "AssignmentKind" NOT NULL,"instructions" JSONB NOT NULL,"fields" JSONB NOT NULL,"rubric" JSONB NOT NULL,
 CONSTRAINT "LearningAssignment_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "LearningAssignment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "LearningLesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "LearningAssignment_lessonId_key" ON "LearningAssignment"("lessonId");
CREATE TABLE "LearningSubmission" (
 "id" UUID NOT NULL,"assignmentId" UUID NOT NULL,"userId" UUID NOT NULL,"response" JSONB NOT NULL,"file" BYTEA,"fileName" TEXT,"mimeType" TEXT,
 "status" "ReviewStatus" NOT NULL DEFAULT 'SUBMITTED',"feedback" TEXT,"rubricScores" JSONB,"reviewerId" UUID,"reviewedAt" TIMESTAMP(3),"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "LearningSubmission_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "LearningSubmission_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "LearningAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "LearningSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "LearningSubmission_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT "LearningSubmission_file_size_check" CHECK ("file" IS NULL OR octet_length("file") <= 5242880)
);
CREATE INDEX "LearningSubmission_userId_assignmentId_createdAt_idx" ON "LearningSubmission"("userId","assignmentId","createdAt");
CREATE INDEX "LearningSubmission_assignmentId_status_idx" ON "LearningSubmission"("assignmentId","status");
