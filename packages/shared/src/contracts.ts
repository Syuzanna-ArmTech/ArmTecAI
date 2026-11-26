import { z } from 'zod';
export const credentials = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(12).max(128),
  })
  .strict();
export const registration = credentials
  .extend({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    confirmPassword: z.string(),
    consent: z.literal(true),
    preferredLanguage: z.enum(['hy', 'en', 'ru']).default('hy'),
  })
  .refine((x) => x.password === x.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Գաղտնաբառերը չեն համընկնում',
  });
export const codeInput = z
  .object({
    code: z.string().max(30000),
    taskVersionId: z.string().uuid(),
    idempotencyKey: z.string().uuid(),
  })
  .strict();
export const draftInput = z
  .object({
    code: z.string().max(30000),
    revision: z.number().int().nonnegative(),
    taskVersionId: z.string().uuid(),
  })
  .strict();
export const aiOutput = z
  .object({
    category: z.enum(['syntax', 'logic', 'topic_misuse', 'unknown']),
    confidence: z.number().min(0).max(1),
    explanation: z.string().min(1).max(1800),
    hint_level: z.number().int().min(1).max(3),
    hint: z.string().min(1).max(1200),
    relevant_skill_ids: z.array(z.string()).max(10),
    contains_full_solution: z.literal(false),
  })
  .strict();
export type AIOutput = z.infer<typeof aiOutput>;
