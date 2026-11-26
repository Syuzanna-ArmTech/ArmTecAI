import { Prisma } from '@prisma/client';
import { db } from './db.js';

// Project JSON in PostgreSQL: catalog requests never transfer full multilingual
// theory/examples from the database into the API process. No grading fields.
export async function courseSummaries(options: { slug?: string; after?: string; take?: number } = {}) {
  const { slug, after, take } = options;
  return db.$queryRaw<{ id: string; slug: string; title: string; description: string; metadata: Prisma.JsonValue; lessons: Prisma.JsonValue }[]>(Prisma.sql`
    SELECT c.id, c.slug, c.title, c.description, c.metadata,
      COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'id', l.id, 'slug', l.slug, 'sortOrder', l."sortOrder",
        'estimatedMinutes', l."estimatedMinutes", 'content',
          (SELECT jsonb_object_agg(language, jsonb_build_object(
            'title', l.content -> language -> 'title',
            'summary', l.content -> language -> 'summary'))
           FROM unnest(ARRAY['hy', 'en', 'ru']) AS language)
      ) ORDER BY l."sortOrder", l.id)
      FROM "LearningLesson" l WHERE l."courseId" = c.id AND l.status = 'PUBLISHED'), '[]'::jsonb) AS lessons
    FROM "Course" c
    WHERE c.status = 'PUBLISHED'
      ${slug ? Prisma.sql`AND (c.slug = ${slug} OR c.id::text = ${slug})` : Prisma.sql`AND EXISTS (SELECT 1 FROM "LearningLesson" l WHERE l."courseId" = c.id AND l.status = 'PUBLISHED')`}
      ${after ? Prisma.sql`AND c.slug > ${after}` : Prisma.empty}
    ORDER BY c.slug
    ${take ? Prisma.sql`LIMIT ${take}` : Prisma.empty}
  `);
}
