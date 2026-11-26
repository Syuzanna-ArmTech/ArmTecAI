-- Initial bootstrap migration; generated locally without Prisma engine. NOT APPLIED.

-- Validate drift against Prisma schema before deploying.

CREATE TYPE "Role" AS ENUM ('LEARNER', 'TEACHER', 'ADMIN');

CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TYPE "JobStatus" AS ENUM ('UNAVAILABLE', 'QUEUED', 'RUNNING', 'PASSED', 'FAILED', 'TIMEOUT');

CREATE TYPE "Visibility" AS ENUM ('PUBLIC', 'HIDDEN');

CREATE TABLE "User" (
  "id" UUID NOT NULL,
  "email" TEXT NOT NULL,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'LEARNER',
  "blocked" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Session" (
  "id" UUID NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "userId" UUID NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmailVerificationToken" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmailVerificationToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PasswordResetToken" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Course" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Group" (
  "id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "courseId" UUID NOT NULL,
  "teacherId" UUID,
  CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Enrollment" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "courseId" UUID NOT NULL,
  "groupId" UUID,
  CONSTRAINT "Enrollment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Topic" (
  "id" UUID NOT NULL,
  "courseId" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL,
  CONSTRAINT "Topic_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Skill" (
  "id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "topicId" UUID NOT NULL,
  CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SkillPrerequisite" (
  "skillId" UUID NOT NULL,
  "prerequisiteId" UUID NOT NULL,
  CONSTRAINT "SkillPrerequisite_skillId_prerequisiteId_pkey" PRIMARY KEY ("skillId", "prerequisiteId")
);

CREATE TABLE "Task" (
  "id" UUID NOT NULL,
  "topicId" UUID NOT NULL,
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TaskVersion" (
  "id" UUID NOT NULL,
  "taskId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "statement" TEXT NOT NULL,
  "objective" TEXT NOT NULL,
  "difficulty" INTEGER NOT NULL,
  "starterCode" TEXT NOT NULL,
  "examples" JSONB NOT NULL,
  "hintPlan" JSONB NOT NULL,
  "referenceSolution" TEXT NOT NULL,
  "tags" TEXT[] NOT NULL,
  "timeLimitMs" INTEGER NOT NULL DEFAULT 2000,
  "memoryLimitMb" INTEGER NOT NULL DEFAULT 64,
  "validatedAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TaskVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TaskSkillLink" (
  "taskVersionId" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  CONSTRAINT "TaskSkillLink_taskVersionId_skillId_pkey" PRIMARY KEY ("taskVersionId", "skillId")
);

CREATE TABLE "TestCase" (
  "id" UUID NOT NULL,
  "taskVersionId" UUID NOT NULL,
  "visibility" "Visibility" NOT NULL,
  "input" JSONB NOT NULL,
  "expected" JSONB NOT NULL,
  "weight" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "TestCase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DraftCode" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "taskVersionId" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DraftCode_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Submission" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "taskVersionId" UUID NOT NULL,
  "idempotencyKey" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "mode" TEXT NOT NULL,
  "status" "JobStatus" NOT NULL DEFAULT 'UNAVAILABLE',
  "score" DOUBLE PRECISION,
  "errorCategory" TEXT,
  "activeMs" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Submission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TestResult" (
  "id" UUID NOT NULL,
  "submissionId" UUID NOT NULL,
  "testCaseId" UUID NOT NULL,
  "passed" BOOLEAN NOT NULL,
  "durationMs" INTEGER NOT NULL,
  CONSTRAINT "TestResult_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AIFeedback" (
  "id" UUID NOT NULL,
  "submissionId" UUID NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AIFeedback_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Hint" (
  "id" UUID NOT NULL,
  "submissionId" UUID NOT NULL,
  "level" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Hint_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HintFeedback" (
  "id" UUID NOT NULL,
  "hintId" UUID NOT NULL,
  "helpful" BOOLEAN NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HintFeedback_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserSkillScore" (
  "userId" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  "score" DOUBLE PRECISION,
  "evidenceCount" INTEGER NOT NULL DEFAULT 0,
  "provisional" BOOLEAN NOT NULL DEFAULT true,
  "ruleVersion" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UserSkillScore_userId_skillId_pkey" PRIMARY KEY ("userId", "skillId")
);

CREATE TABLE "SkillScoreHistory" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  "score" DOUBLE PRECISION,
  "ruleVersion" TEXT NOT NULL,
  "evidence" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillScoreHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "NextTaskRecommendation" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "taskVersionId" UUID NOT NULL,
  "reasonCode" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "scoreSnapshot" DOUBLE PRECISION,
  "ruleVersion" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NextTaskRecommendation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Assessment" (
  "id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "pairKey" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "groupId" UUID NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "durationMinutes" INTEGER NOT NULL,
  "attemptLimit" INTEGER NOT NULL DEFAULT 1,
  "allowHints" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Assessment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssessmentVariant" (
  "id" UUID NOT NULL,
  "assessmentId" UUID NOT NULL,
  "label" TEXT NOT NULL,
  CONSTRAINT "AssessmentVariant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssessmentTask" (
  "id" UUID NOT NULL,
  "variantId" UUID NOT NULL,
  "taskVersionId" UUID NOT NULL,
  "weight" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "AssessmentTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssessmentAttempt" (
  "id" UUID NOT NULL,
  "assessmentId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "score" DOUBLE PRECISION,
  CONSTRAINT "AssessmentAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssessmentAnswer" (
  "id" UUID NOT NULL,
  "attemptId" UUID NOT NULL,
  "submissionId" UUID NOT NULL,
  CONSTRAINT "AssessmentAnswer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AnalyticsEvent" (
  "id" UUID NOT NULL,
  "actorId" UUID NOT NULL,
  "type" TEXT NOT NULL,
  "taskVersionId" UUID,
  "metrics" JSONB NOT NULL,
  "schemaVersion" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
  "id" UUID NOT NULL,
  "actorId" UUID,
  "role" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "target" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "summary" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SystemSetting" (
  "key" TEXT NOT NULL,
  "value" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "ResearchParticipant" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  CONSTRAINT "ResearchParticipant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ResearchConsent" (
  "id" UUID NOT NULL,
  "participantId" UUID NOT NULL,
  "policyVersion" TEXT NOT NULL,
  "accepted" BOOLEAN NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ResearchConsent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

CREATE INDEX "Session_userId_idx" ON "Session"("userId");

CREATE UNIQUE INDEX "EmailVerificationToken_tokenHash_key" ON "EmailVerificationToken"("tokenHash");

CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

CREATE UNIQUE INDEX "Course_slug_key" ON "Course"("slug");

CREATE UNIQUE INDEX "Enrollment_userId_courseId_key" ON "Enrollment"("userId", "courseId");

CREATE INDEX "Enrollment_groupId_idx" ON "Enrollment"("groupId");

CREATE UNIQUE INDEX "Topic_slug_key" ON "Topic"("slug");

CREATE UNIQUE INDEX "TaskVersion_taskId_version_key" ON "TaskVersion"("taskId", "version");

CREATE UNIQUE INDEX "DraftCode_userId_taskVersionId_key" ON "DraftCode"("userId", "taskVersionId");

CREATE UNIQUE INDEX "Submission_userId_idempotencyKey_key" ON "Submission"("userId", "idempotencyKey");

CREATE INDEX "Submission_userId_createdAt_idx" ON "Submission"("userId", "createdAt");

CREATE UNIQUE INDEX "TestResult_submissionId_testCaseId_key" ON "TestResult"("submissionId", "testCaseId");

CREATE UNIQUE INDEX "Hint_submissionId_level_key" ON "Hint"("submissionId", "level");

CREATE UNIQUE INDEX "AssessmentTask_variantId_taskVersionId_key" ON "AssessmentTask"("variantId", "taskVersionId");

CREATE INDEX "AssessmentAttempt_userId_assessmentId_idx" ON "AssessmentAttempt"("userId", "assessmentId");

CREATE UNIQUE INDEX "AssessmentAnswer_attemptId_submissionId_key" ON "AssessmentAnswer"("attemptId", "submissionId");

CREATE INDEX "AnalyticsEvent_actorId_createdAt_idx" ON "AnalyticsEvent"("actorId", "createdAt");

CREATE UNIQUE INDEX "ResearchParticipant_userId_key" ON "ResearchParticipant"("userId");

ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EmailVerificationToken" ADD CONSTRAINT "EmailVerificationToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Group" ADD CONSTRAINT "Group_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Group" ADD CONSTRAINT "Group_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Topic" ADD CONSTRAINT "Topic_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Skill" ADD CONSTRAINT "Skill_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SkillPrerequisite" ADD CONSTRAINT "SkillPrerequisite_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SkillPrerequisite" ADD CONSTRAINT "SkillPrerequisite_prerequisiteId_fkey" FOREIGN KEY ("prerequisiteId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Task" ADD CONSTRAINT "Task_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TaskVersion" ADD CONSTRAINT "TaskVersion_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TaskSkillLink" ADD CONSTRAINT "TaskSkillLink_taskVersionId_fkey" FOREIGN KEY ("taskVersionId") REFERENCES "TaskVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TaskSkillLink" ADD CONSTRAINT "TaskSkillLink_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TestCase" ADD CONSTRAINT "TestCase_taskVersionId_fkey" FOREIGN KEY ("taskVersionId") REFERENCES "TaskVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DraftCode" ADD CONSTRAINT "DraftCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DraftCode" ADD CONSTRAINT "DraftCode_taskVersionId_fkey" FOREIGN KEY ("taskVersionId") REFERENCES "TaskVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Submission" ADD CONSTRAINT "Submission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Submission" ADD CONSTRAINT "Submission_taskVersionId_fkey" FOREIGN KEY ("taskVersionId") REFERENCES "TaskVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TestResult" ADD CONSTRAINT "TestResult_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TestResult" ADD CONSTRAINT "TestResult_testCaseId_fkey" FOREIGN KEY ("testCaseId") REFERENCES "TestCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AIFeedback" ADD CONSTRAINT "AIFeedback_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Hint" ADD CONSTRAINT "Hint_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HintFeedback" ADD CONSTRAINT "HintFeedback_hintId_fkey" FOREIGN KEY ("hintId") REFERENCES "Hint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "UserSkillScore" ADD CONSTRAINT "UserSkillScore_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "UserSkillScore" ADD CONSTRAINT "UserSkillScore_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SkillScoreHistory" ADD CONSTRAINT "SkillScoreHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SkillScoreHistory" ADD CONSTRAINT "SkillScoreHistory_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "NextTaskRecommendation" ADD CONSTRAINT "NextTaskRecommendation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "NextTaskRecommendation" ADD CONSTRAINT "NextTaskRecommendation_taskVersionId_fkey" FOREIGN KEY ("taskVersionId") REFERENCES "TaskVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssessmentVariant" ADD CONSTRAINT "AssessmentVariant_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssessmentTask" ADD CONSTRAINT "AssessmentTask_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "AssessmentVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssessmentTask" ADD CONSTRAINT "AssessmentTask_taskVersionId_fkey" FOREIGN KEY ("taskVersionId") REFERENCES "TaskVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssessmentAnswer" ADD CONSTRAINT "AssessmentAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "AssessmentAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AssessmentAnswer" ADD CONSTRAINT "AssessmentAnswer_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ResearchParticipant" ADD CONSTRAINT "ResearchParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ResearchConsent" ADD CONSTRAINT "ResearchConsent_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "ResearchParticipant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
