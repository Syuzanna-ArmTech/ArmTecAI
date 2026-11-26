-- Harden only the new quiz tables; no existing learning/auth data is altered.
ALTER TABLE "ProgrammingQuizQuestion" ADD CONSTRAINT "quiz_four_options" CHECK (
  COALESCE(jsonb_array_length(content->'hy'->'options') = 4, false) AND
  COALESCE(jsonb_array_length(content->'en'->'options') = 4, false) AND
  COALESCE(jsonb_array_length(content->'ru'->'options') = 4, false)
);
ALTER TABLE "ProgrammingQuizQuestion" ADD CONSTRAINT "quiz_review_before_activation" CHECK (NOT active OR verified);
ALTER TABLE "ProgrammingQuizItem" ADD CONSTRAINT "quiz_snapshot_options" CHECK (jsonb_array_length("optionOrder") = 4);
ALTER TABLE "ProgrammingQuizAttempt" ADD CONSTRAINT "quiz_finish_window" CHECK ("finishedAt" IS NULL OR ("finishedAt" >= "startedAt" AND "finishedAt" <= "expiresAt"));
