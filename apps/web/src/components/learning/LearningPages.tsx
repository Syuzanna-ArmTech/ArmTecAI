'use client';
import { useTranslations } from '../LocaleProvider';
import Link from 'next/link';
import {
  sampleCourse,
  sampleLessons,
  type Lesson,
} from '../../lib/learning-content';
import { CodeSnippet } from './CodeSnippet';
import {
  CourseProgress,
  CompleteLessonButton,
  ProgressStorageNote,
} from './CourseProgress';
import { LessonQuestions } from './LessonQuestions';
import { LessonAssistant } from './LessonAssistant';

export function SampleCoursePage({ basePath }: { basePath: string }) {
  const { t, text } = useTranslations();
  const coursePath = basePath + '/' + sampleCourse.slug;
  return (
    <div className="learning-container">
      <div className="learning-breadcrumb">
        <Link href={basePath}>{t('page.001')}</Link>
        <span>/</span>
        <span>{text(sampleCourse.title)}</span>
      </div>
      <header className="course-detail-header">
        <div>
          <div className="course-meta">
            <span className="pill">{t('LearningPages.001')}</span>
            <span className="pill">{t('CourseCatalog.009')}</span>
          </div>
          <h1>{text(sampleCourse.title)}</h1>
          <p>{text(sampleCourse.description)}</p>
          <div className="course-facts">
            <span>
              {sampleLessons.length} {t('LearningPages.002')}
            </span>
            <span>{t('LearningPages.003')}</span>
            <span>{t('LearningPages.004')}</span>
          </div>
          <Link
            className="button"
            href={coursePath + '/' + sampleLessons[0].slug}
          >
            {t('LearningPages.005')}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="course-overview-card">
          <h2>{t('LearningPages.006')}</h2>
          <CourseProgress />
          <p>{t('LearningPages.007')}</p>
        </div>
      </header>
      <section className="learning-outcomes">
        <h2>{t('LearningPages.008')}</h2>
        <ul>
          {sampleCourse.outcomes.map((outcome) => (
            <li key={outcome}>
              <span aria-hidden="true">✓</span>
              {text(outcome)}
            </li>
          ))}
        </ul>
      </section>
      <section className="course-lessons-section">
        <div className="lesson-section-kicker">{t('LearningPages.009')}</div>
        <h2>{t('LearningPages.010')}</h2>
        <ol className="course-lessons">
          {sampleLessons.map((lesson, index) => (
            <li key={lesson.id}>
              <Link href={coursePath + '/' + lesson.slug}>
                <span className="lesson-list-number">
                  {text(String(index + 1).padStart(2, '0'))}
                </span>
                <div>
                  <h3>{text(lesson.title)}</h3>
                  <p>{text(lesson.summary)}</p>
                  <span>
                    {lesson.estimatedMinutes} {t('LearningPages.011')}
                    {lesson.questions.length}
                    {text(' ')}
                    {t('LearningPages.012')}
                    {text(lesson.difficulty)}
                  </span>
                </div>
                <span className="lesson-list-arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <ProgressStorageNote />
    </div>
  );
}

export function SampleLessonPage({
  basePath,
  lesson,
}: {
  basePath: string;
  lesson: Lesson;
}) {
  const { t, text } = useTranslations();
  const index = sampleLessons.findIndex((item) => item.id === lesson.id),
    coursePath = basePath + '/' + sampleCourse.slug;
  const previous = sampleLessons[index - 1],
    next = sampleLessons[index + 1];
  return (
    <div className="learning-container lesson-page">
      <nav className="learning-breadcrumb" aria-label={t('LearningPages.014')}>
        <Link href={basePath}>{t('page.001')}</Link>
        <span>/</span>
        <Link href={coursePath}>{text(sampleCourse.title)}</Link>
        <span>/</span>
        <span>
          {t('LearningPages.015')}
          {text(index + 1)}
        </span>
      </nav>
      <div className="lesson-layout">
        <aside className="lesson-sidebar">
          <Link href={coursePath} className="lesson-sidebar-title">
            {t('LearningPages.016')}
          </Link>
          <span className="lesson-sidebar-caption">
            {t('LearningPages.017')}
          </span>
          <nav aria-label={t('LearningPages.018')}>
            {sampleLessons.map((item, position) => (
              <Link
                href={coursePath + '/' + item.slug}
                aria-current={item.id === lesson.id ? 'page' : undefined}
                key={item.id}
              >
                <span>{text(String(position + 1).padStart(2, '0'))}</span>
                <span>{text(item.title)}</span>
              </Link>
            ))}
          </nav>
          <CourseProgress />
          <a href="#lesson-assistant" className="button secondary">
            {t('LearningPages.019')}
          </a>
        </aside>
        <article className="lesson-main">
          <header className="lesson-header">
            <div className="lesson-section-kicker">
              {t('LearningPages.020')}
              {text(String(index + 1).padStart(2, '0'))} /{text(' ')}
              {text(String(sampleLessons.length).padStart(2, '0'))}
            </div>
            <h1>{text(lesson.title)}</h1>
            <p>{text(lesson.summary)}</p>
            <div className="course-meta">
              <span className="pill">{text(lesson.difficulty)}</span>
              <span className="pill">
                {t('LearningPages.021')}
                {lesson.estimatedMinutes} {t('DataView.037')}
              </span>
              <span className="pill">
                {lesson.questions.length} {t('LearningPages.022')}
              </span>
            </div>
          </header>
          <section className="lesson-objectives">
            <h2>{t('LearningPages.023')}</h2>
            <ul>
              {lesson.objectives.map((objective) => (
                <li key={objective}>{text(objective)}</li>
              ))}
            </ul>
          </section>
          <section id="theory" className="lesson-section">
            <div className="lesson-section-kicker">
              {t('LearningPages.024')}
            </div>
            <h2>{t('LearningPages.025')}</h2>
            {lesson.sections.map((section) => (
              <div className="lesson-theory-block" key={section.title}>
                <h3>{text(section.title)}</h3>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{text(paragraph)}</p>
                ))}
              </div>
            ))}
          </section>
          <section id="examples" className="lesson-section">
            <div className="lesson-section-kicker">
              {t('LearningPages.026')}
            </div>
            <h2>{t('LearningPages.027')}</h2>
            {lesson.examples.map((example) => (
              <figure className="lesson-example" key={example.title}>
                <figcaption>{text(example.title)}</figcaption>
                <CodeSnippet code={example.code} />
                <div className="lesson-example-output">
                  <span>{t('LearningPages.028')}</span>
                  <pre>{example.output}</pre>
                </div>
                <p>{text(example.explanation)}</p>
              </figure>
            ))}
          </section>
          <aside className="lesson-key-notes">
            <h2>{t('LearningPages.029')}</h2>
            <ul>
              {lesson.notes.map((note) => (
                <li key={note}>{text(note)}</li>
              ))}
            </ul>
          </aside>
          <LessonQuestions
            key={lesson.id}
            lessonId={lesson.id}
            questions={lesson.questions}
          />
          <section id="practice" className="lesson-section">
            <div className="lesson-section-kicker">
              {t('LearningPages.030')}
            </div>
            <h2>{t('LearningPages.031')}</h2>
            <p>{text(lesson.practice.prompt)}</p>
            <CodeSnippet
              code={text(lesson.practice.starterCode)}
              label={t('LearningPages.032')}
            />
            <details className="practice-hint">
              <summary>{t('LearningPages.033')}</summary>
              <p>{text(lesson.practice.hint)}</p>
            </details>
            <p className="fine">{t('LearningPages.034')}</p>
          </section>
          <LessonAssistant
            key={'assistant-' + lesson.id}
            lessonId={lesson.id}
            title={lesson.title}
          />
          <section className="lesson-finish">
            <h2>{t('LearningPages.035')}</h2>
            <CompleteLessonButton lessonId={lesson.id} />
            <nav
              className="lesson-next-prev"
              aria-label={t('LearningPages.036')}
            >
              <Link
                href={previous ? coursePath + '/' + previous.slug : coursePath}
              >
                <span>
                  ←{' '}
                  {text(
                    previous ? t('LearningPages.037') : t('LearningPages.038'),
                  )}
                </span>
                <strong>{text(previous?.title ?? sampleCourse.title)}</strong>
              </Link>
              <Link href={next ? coursePath + '/' + next.slug : coursePath}>
                <span>
                  {text(next ? t('LearningPages.039') : t('LearningPages.040'))}{' '}
                  →
                </span>
                <strong>{text(next?.title ?? t('LearningPages.041'))}</strong>
              </Link>
            </nav>
          </section>
        </article>
      </div>
    </div>
  );
}
