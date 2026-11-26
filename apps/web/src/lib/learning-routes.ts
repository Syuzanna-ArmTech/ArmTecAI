import { findSampleLesson, sampleCourse } from './learning-content';
export function resolveSampleLearningPath(path: string[]) {
  const offset =
    path[0] === 'courses'
      ? 1
      : path[0] === 'learn' && path[1] === 'courses'
        ? 2
        : 0;
  if (!offset) return null;
  const basePath = offset === 1 ? '/courses' : '/learn/courses',
    rest = path.slice(offset);
  if (!rest.length) return { kind: 'catalog' as const, basePath };
  // All non-sample learner course IDs continue through existing auth/database guards.
  if (rest[0] !== sampleCourse.slug) return null;
  if (rest.length === 1) return { kind: 'course' as const, basePath };
  if (rest.length === 2) {
    const lesson = findSampleLesson(rest[1]);
    if (lesson) return { kind: 'lesson' as const, basePath, lesson };
  }
  return { kind: 'not-found' as const, basePath };
}
