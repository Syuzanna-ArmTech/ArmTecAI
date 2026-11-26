export type Localized = Record<'hy' | 'en' | 'ru', string>;
export type Material = {
  title: string;
  summary: string;
  objectives: string[];
  sections: { title: string; paragraphs: string[] }[];
  examples: { title: string; code: string; explanation: string }[];
};
export type AcademyLesson = {
  id: string;
  slug: string;
  sortOrder: number;
  estimatedMinutes: number;
  content: Record<'hy' | 'en' | 'ru', Material>;
  questions?: {
    id: string;
    prompt: Localized;
    options: Record<'hy' | 'en' | 'ru', string[]>;
  }[];
  assignment?: {
    id: string;
    kind: 'CODE' | 'TEXT' | 'DESIGN';
    instructions: Localized;
    fields: { id: string; label: Localized }[];
    rubric: { id: string; label: Localized; max: number }[];
  };
};
export type AcademyCourse = {
  id: string;
  slug: string;
  title: string;
  description: string;
  metadata: {
    category: string;
    symbol: string;
    title: Localized;
    description: Localized;
    difficulty: Localized;
    prerequisite: Localized;
    objectives: Record<'hy' | 'en' | 'ru', string[]>;
    sources: string[];
  };
  lessons: AcademyLesson[];
};
export type AcademyMe = {
  enrollments: { courseId: string }[];
  progress: {
    lessonId: string;
    completed: boolean;
    answers: {
      answers?: Record<string, number>;
      correct?: number;
      total?: number;
    };
  }[];
  submissions: {
    id: string;
    assignmentId: string;
    response: Record<string, string>;
    fileName?: string;
    status: string;
    feedback?: string;
    rubricScores?: Record<string, number>;
  }[];
};
export const emptyAcademyMe: AcademyMe = {
  enrollments: [],
  progress: [],
  submissions: [],
};
export function courseCompletion(course: AcademyCourse, me: AcademyMe) {
  return course.lessons.filter((l) => lessonCompleted(course, l, me)).length;
}
export function lessonCompleted(
  course: AcademyCourse,
  lesson: AcademyLesson,
  me: AcademyMe,
) {
  return me.progress.some(
    (p) =>
      p.completed &&
      (p.lessonId === lesson.id ||
        (course.slug === 'javascript' && p.lessonId === 'js-' + lesson.slug)),
  );
}
