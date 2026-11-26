import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { quizBank, quizTopics } from './programming-quiz-bank.mjs';
import {
  validateQuestion,
  MIN_BANK,
} from '../apps/api/src/programming-quiz-domain.mjs';
const db = new PrismaClient();
try {
  quizBank.forEach(validateQuestion);
  if (
    quizBank.length < MIN_BANK ||
    new Set(quizBank.map((q) => q.semanticKey)).size !== quizBank.length
  )
    throw Error('Invalid bank');
  await db.$transaction(
    async (tx) => {
      await tx.programmingQuizLanguage.upsert({
        where: { slug: 'javascript' },
        create: {
          slug: 'javascript',
          name: 'JavaScript',
          description: {
            hy: 'Լեզվի հիմքերից մինչև DOM և ասինխրոն կոդ։',
            en: 'From language foundations to DOM and async code.',
            ru: 'От основ языка до DOM и асинхронного кода.',
          },
          enabled: true,
        },
        update: {},
      });
      for (const topic of quizTopics)
        await tx.programmingQuizTopic.upsert({
          where: { id: topic.id },
          create: topic,
          update: {},
        });
      // Never overwrite staff edits or existing attempt snapshots when reseeding.
      for (const q of quizBank)
        await tx.programmingQuizQuestion.upsert({
          where: { id: q.id },
          create: q,
          update: {},
        });
    },
    { timeout: 30000 },
  );
  console.log(
    `JavaScript bank validated: ${quizBank.length} questions / ${quizTopics.length} topics. Idempotent import complete.`,
  );
} finally {
  await db.$disconnect();
}
