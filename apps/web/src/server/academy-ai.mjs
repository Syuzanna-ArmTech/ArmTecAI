// Explicit allowlist: never spread DB records into tutor context.
export function academyLessonContext(record, locale) {
  const material = record.content[locale];
  return {
    id: record.id,
    title: material.title,
    summary: material.summary,
    objectives: material.objectives,
    sections: material.sections,
    examples: material.examples,
    courseTitle: record.course.metadata.title[locale],
    subject: record.course.slug,
    notes: [],
    questions: record.questions.map((q) => ({
      question: q.prompt[locale],
      options: q.options[locale],
    })),
    practice: { prompt: record.assignment?.instructions[locale] ?? '' },
  };
}
