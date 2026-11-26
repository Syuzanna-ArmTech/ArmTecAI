// Owner diagnostic. Secrets, SDK error messages/bodies, and prompts are never logged.
// --live explicitly authorizes a genuine, potentially billable tutor request.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  lessonAIConfiguration,
  createOpenAIClient,
  answerLessonQuestion,
  validateLessonChat,
} from '../apps/web/src/server/lesson-ai.mjs';
import { sanitizedProviderDiagnostic } from '../apps/web/src/server/openai-recovery.mjs';
import { sampleLessons } from '../apps/web/src/lib/learning-content.ts';
const rootEnv = fileURLToPath(new URL('../.env', import.meta.url));
if (fs.existsSync(rootEnv)) process.loadEnvFile(rootEnv);
const configuration = lessonAIConfiguration(process.env);
console.log(
  JSON.stringify({
    event: 'openai_configuration',
    keyConfigured: !!configuration.key,
    model: configuration.model,
    organizationConfigured: !!configuration.organization,
    projectConfigured: !!configuration.project,
    scope: configuration.project
      ? 'explicit server project'
      : 'key default project',
    sdkRetries: 0,
  }),
);
if (!process.argv.includes('--live')) {
  console.log(
    JSON.stringify({
      liveTested: false,
      instruction:
        'Use --live to test the configured provider; API billing may apply.',
    }),
  );
} else {
  const client = await createOpenAIClient(configuration);
  try {
    const model = await client.models.retrieve(configuration.model);
    console.log(
      JSON.stringify({
        event: 'openai_model_access',
        accessible: model.id === configuration.model,
      }),
    );
  } catch (error) {
    console.log(
      JSON.stringify({
        event: 'openai_model_access',
        accessible: false,
        ...sanitizedProviderDiagnostic(error),
      }),
    );
  }
  const input = validateLessonChat({
    lessonId: 'js-variables',
    action: 'ask',
    message: 'Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։',
    consent: true,
    locale: 'hy',
  });
  try {
    const first = await answerLessonQuestion({
      lesson: sampleLessons[0],
      input,
      configuration,
      clientFactory: async () => client,
      requestId: 'owner-live-probe',
    });
    console.log(
      JSON.stringify({
        event: 'openai_real_answer',
        success: true,
        armenian: /[\u0530-\u058f]/.test(first.reply),
        characters: first.reply.length,
      }),
    );
    const followup = await answerLessonQuestion({
      lesson: sampleLessons[0],
      configuration,
      clientFactory: async () => client,
      requestId: 'owner-live-followup',
      input: validateLessonChat({
        ...input,
        message: 'Իսկ const-ը ինչո՞վ է տարբերվում let-ից։',
        history: [
          { role: 'user', text: input.message },
          { role: 'assistant', text: first.reply },
        ],
      }),
    });
    console.log(
      JSON.stringify({
        event: 'openai_real_followup',
        success: true,
        armenian: /[\u0530-\u058f]/.test(followup.reply),
        characters: followup.reply.length,
      }),
    );
  } catch (error) {
    console.log(
      JSON.stringify({
        event: 'openai_live_blocked',
        success: false,
        code: error.code,
        status: error.status,
        origin: error.origin,
      }),
    );
    process.exitCode = 2;
  }
}
