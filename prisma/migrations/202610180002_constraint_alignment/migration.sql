BEGIN;
ALTER TABLE "LessonProgress" DROP CONSTRAINT "LessonProgress_userId_fkey";
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PasswordResetDelivery" DROP CONSTRAINT "PasswordResetDelivery_resetId_fkey";
ALTER TABLE "PasswordResetDelivery" ADD CONSTRAINT "PasswordResetDelivery_resetId_fkey"
  FOREIGN KEY ("resetId") REFERENCES "PasswordResetToken"(id) ON DELETE CASCADE ON UPDATE CASCADE;
-- Align names from the original hand-authored migration; rows and keys are unchanged.
ALTER TABLE "SkillPrerequisite" RENAME CONSTRAINT "SkillPrerequisite_skillId_prerequisiteId_pkey" TO "SkillPrerequisite_pkey";
ALTER TABLE "TaskSkillLink" RENAME CONSTRAINT "TaskSkillLink_taskVersionId_skillId_pkey" TO "TaskSkillLink_pkey";
ALTER TABLE "UserSkillScore" RENAME CONSTRAINT "UserSkillScore_userId_skillId_pkey" TO "UserSkillScore_pkey";
COMMIT;
