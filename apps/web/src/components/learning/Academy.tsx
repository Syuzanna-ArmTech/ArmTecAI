'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from '../LocaleProvider';
import { useSession } from '../SessionProvider';
import { api } from '../../lib/api';
import {
  type AcademyCourse,
  type AcademyLesson,
  type AcademyMe,
  emptyAcademyMe,
  courseCompletion,
  lessonCompleted,
} from '../../lib/academy';
import { CodeSnippet } from './CodeSnippet';
import { LessonAssistant } from './LessonAssistant';
import { CatalogCourseIllustration } from './CatalogCourseIllustration';

function useAcademyMe() {
  const { user, status } = useSession();
  const [me, setMe] = useState<AcademyMe>(emptyAcademyMe),
    [error, setError] = useState('');
  async function refresh() {
    if (user) {
      const next = await api('/academy/me');
      setMe(next);
    }
  }
  useEffect(() => {
    let active = true;
    setMe(emptyAcademyMe);
    setError('');
    if (user)
      api('/academy/me')
        .then((data) => {
          if (active) setMe(data);
        })
        .catch(() => {
          if (active) setError('Academy.loadError');
        });
    return () => {
      active = false;
    };
  }, [user?.id]);
  return { me, refresh, error, user, status };
}
function CourseMeter({ course, me }: { course: AcademyCourse; me: AcademyMe }) {
  const { t } = useTranslations(),
    done = courseCompletion(course, me);
  return (
    <div className="academy-meter">
      <span>
        {t('Academy.progress')}: {done} / {course.lessons.length}
      </span>
      <progress
        value={done}
        max={course.lessons.length}
        aria-label={t('Academy.progress')}
      />
    </div>
  );
}
export function AcademyCatalog({ basePath }: { basePath: string }) {
  const { t, locale } = useTranslations();
  const { me, error: progressError, user } = useAcademyMe();
  const [courses, setCourses] = useState<AcademyCourse[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api('/academy/catalog' + (cursor ? '?after=' + encodeURIComponent(cursor) : ''), { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setCourses((previous) => cursor ? [...previous, ...data.courses] : data.courses);
        setNextCursor(data.nextCursor);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Academy.loadError');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [cursor]);
  return (
    <section
      className="academy-catalog"
      aria-labelledby="academy-catalog-title"
    >
      <h2 id="academy-catalog-title">{t('Academy.catalog')}</h2>
      {loading && <p role="status">{t('Academy.loading')}</p>}
      {(error || progressError) && (
        <p className="error" role="alert">
          {t(error || progressError)}
        </p>
      )}
      <div className="academy-course-grid">
        {[...courses]
          .sort((a, b) => {
            const order = [
              'javascript',
              'nodejs',
              'reactjs',
              'smm',
              'graphic-design',
            ];
            const rank = (slug: string) => order.includes(slug) ? order.indexOf(slug) : order.length;
            return rank(a.slug) - rank(b.slug);
          })
          .map((course) => (
            <article
              className={`academy-course-card academy-theme-${course.slug}`}
              key={course.id}
            >
              <div className="academy-course-art" aria-hidden="true">
                <span className="catalog-cover-light" />
                <span className="catalog-cover-orbit" />
                <div className="catalog-cover-caption">
                  <span className="catalog-cover-accent" />
                  <b>
                    {course.slug === 'javascript'
                      ? 'JavaScript'
                      : course.slug === 'nodejs'
                        ? 'Node.js'
                        : course.slug === 'reactjs'
                          ? 'React'
                          : course.slug === 'smm'
                            ? 'SMM'
                            : course.slug === 'graphic-design'
                              ? 'Design'
                              : course.metadata.title[locale]}
                  </b>
                </div>
                <div className="catalog-cover-glass">
                  <CatalogCourseIllustration
                    slug={course.slug}
                    symbol={course.metadata.symbol}
                  />
                </div>
              </div>
              <div className="academy-card-content">
                <div className="course-meta">
                  <span className="pill">
                    {course.metadata.difficulty[locale]}
                  </span>
                  <span className="pill">
                    {t(`Academy.category.${course.metadata.category}`)}
                  </span>
                </div>
                <h3>{course.metadata.title[locale]}</h3>
                <p className="catalog-course-description">
                  {course.metadata.description[locale]}
                </p>
                <div className="course-facts">
                  <span>
                    {course.lessons.length} {t('CourseCatalog.010')}
                  </span>
                  <span>
                    {course.lessons.reduce((s, l) => s + l.estimatedMinutes, 0)}{' '}
                    {t('DataView.037')}
                  </span>
                </div>
                <div className="catalog-card-status">
                  {user ? (
                    <CourseMeter course={course} me={me} />
                  ) : (
                    <p className="fine">{t('Academy.signInProgress')}</p>
                  )}
                </div>
                <Link className="button" href={`${basePath}/${course.slug}`}>
                  <span>{t('Academy.open')}</span>
                  <svg
                    className="catalog-button-arrow"
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <path d="M4 12h15m-6-6 6 6-6 6" />
                  </svg>
                </Link>
              </div>
            </article>
          ))}
      </div>
      {!loading && !error && !courses.length && <p>{t('Academy.empty')}</p>}
      {nextCursor && <button className="button secondary" disabled={loading} onClick={() => setCursor(nextCursor)}>{t('Academy.loadMore')}</button>}
      <Link
        href={basePath + '/javascript-himunqner'}
        className="academy-legacy-link"
      >
        {t('Academy.legacyJS')}
      </Link>
    </section>
  );
}
export function AcademyPage({
  slug,
  lessonSlug,
  basePath,
}: {
  slug: string;
  lessonSlug?: string;
  basePath: string;
}) {
  const { t, locale } = useTranslations();
  const { me, refresh, user, status, error: progressError } = useAcademyMe();
  const [course, setCourse] = useState<AcademyCourse | null>(null),
    [lesson, setLesson] = useState<AcademyLesson | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setCourse(null);
    setLesson(null);
    setError('');
    const controller = new AbortController();
    api('/academy/courses/' + encodeURIComponent(slug) + '?view=summary', { signal: controller.signal })
      .then(async (data: AcademyCourse) => {
        if (!active) return;
        setCourse(data);
        if (lessonSlug) {
          const item = data.lessons.find((l) => l.slug === lessonSlug);
          if (!item) {
            setError('Academy.notFound');
            return;
          }
          const full = await api('/academy/lessons/' + item.id, { signal: controller.signal });
          if (active) setLesson(full);
        }
      })
      .catch(() => {
        if (active) setError('Academy.loadError');
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [slug, lessonSlug]);
  const enrolled =
    course && me.enrollments.some((e) => e.courseId === course.id);
  async function enroll() {
    if (!course || busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/courses/' + course.id + '/enroll', {
        method: 'POST',
        body: '{}',
      });
      await refresh();
    } catch {
      setError('Academy.saveError');
    } finally {
      setBusy(false);
    }
  }
  if (!course)
    return (
      <div className="learning-container">
        <p role={error ? 'alert' : 'status'}>{t(error || 'Academy.loading')}</p>
      </div>
    );
  const path = basePath + '/' + course.slug,
    title = course.metadata.title[locale];
  const start =
    course.lessons.find((l) => !lessonCompleted(course, l, me)) ??
    course.lessons[0];
  const enrollment = (
    <div className="academy-enrollment">
      {status === 'loading' ? (
        <p>{t('Academy.loading')}</p>
      ) : !user ? (
        <Link className="button" href="/login">
          {t('Academy.signInEnroll')}
        </Link>
      ) : !enrolled ? (
        <button className="button" disabled={busy} onClick={enroll}>
          {t('Academy.enroll')}
        </button>
      ) : (
        <p className="pill">{t('Academy.enrolled')}</p>
      )}
    </div>
  );
  return (
    <div className="learning-container academy-detail">
      <nav className="learning-breadcrumb" aria-label={t('LearningPages.014')}>
        <Link href={basePath}>{t('page.001')}</Link>
        <span>/</span>
        <Link href={path}>{title}</Link>
        {lesson && (
          <>
            <span>/</span>
            <span>{lesson.content[locale].title}</span>
          </>
        )}
      </nav>
      {(error || progressError) && (
        <p role="alert" className="error">
          {t(error || progressError)}
        </p>
      )}
      {!lessonSlug ? (
        <>
          <header className="course-detail-header">
            <div>
              <span className="pill">{course.metadata.difficulty[locale]}</span>
              <h1>{title}</h1>
              <p>{course.metadata.description[locale]}</p>
              <p>
                <strong>{t('Academy.prerequisites')}</strong>{' '}
                {course.metadata.prerequisite[locale]}
              </p>
              {enrollment}
              {start && (
                <Link
                  className="button secondary"
                  href={path + '/' + start.slug}
                >
                  {t('Academy.start')}
                </Link>
              )}
            </div>
            <div className="course-overview-card">
              <h2>{t('Academy.progress')}</h2>
              {user ? (
                <CourseMeter course={course} me={me} />
              ) : (
                <p>{t('Academy.signInProgress')}</p>
              )}
              <p>{t('Academy.completionRule')}</p>
            </div>
          </header>
          <section className="learning-outcomes">
            <h2>{t('LearningPages.008')}</h2>
            <ul>
              {course.metadata.objectives[locale].map((o, i) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
          </section>
          <section className="course-lessons-section">
            <h2>{t('LearningPages.010')}</h2>
            <ol className="course-lessons">
              {course.lessons.map((l, i) => (
                <li key={l.id}>
                  <Link href={path + '/' + l.slug}>
                    <span className="lesson-list-number">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <h3>{l.content[locale].title}</h3>
                      <p>{l.content[locale].summary}</p>
                      <span>
                        {l.estimatedMinutes} {t('DataView.037')}
                        {lessonCompleted(course, l, me) ? ' ✓' : ''}
                      </span>
                    </div>
                    <span aria-hidden="true">↗</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
          <section className="lesson-section">
            <h2>{t('Academy.sources')}</h2>
            <ul>
              {course.metadata.sources.map((url) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {new URL(url).hostname}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : lesson ? (
        <>
          <header className="lesson-header">
            <span className="pill">{title}</span>
            <h1>{lesson.content[locale].title}</h1>
            <p>{lesson.content[locale].summary}</p>
            <span>
              {lesson.estimatedMinutes} {t('DataView.037')}
            </span>
          </header>
          <div className="academy-lesson-layout">
            <aside className="lesson-sidebar">
              <nav aria-label={t('LearningPages.018')}>
                {course.lessons.map((l, i) => (
                  <Link
                    key={l.id}
                    href={path + '/' + l.slug}
                    aria-current={l.id === lesson.id ? 'page' : undefined}
                  >
                    <span>{i + 1}</span>
                    <span>{l.content[locale].title}</span>
                  </Link>
                ))}
              </nav>
              <CourseMeter course={course} me={me} />
            </aside>
            <article className="lesson-main">
              <section className="lesson-objectives">
                <h2>{t('LearningPages.023')}</h2>
                <ul>
                  {lesson.content[locale].objectives.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </section>
              <section className="lesson-section">
                <h2>{t('LearningPages.025')}</h2>
                {lesson.content[locale].sections.map((s, i) => (
                  <div className="lesson-theory-block" key={i}>
                    <h3>{s.title}</h3>
                    {s.paragraphs.map((p, j) => (
                      <p key={j}>{p}</p>
                    ))}
                  </div>
                ))}
              </section>
              <section className="lesson-section">
                <h2>{t('LearningPages.027')}</h2>
                {lesson.content[locale].examples.map((e, i) => (
                  <figure className="lesson-example" key={i}>
                    <figcaption>{e.title}</figcaption>
                    {e.code && <CodeSnippet code={e.code} />}
                    <p>{e.explanation}</p>
                  </figure>
                ))}
              </section>
              {enrollment}
              <AcademyWork
                key={lesson.id + ':' + (user?.id ?? 'guest')}
                lesson={lesson}
                enabled={!!enrolled}
                me={me}
                refresh={refresh}
              />
              <LessonAssistant
                key={'ai-' + lesson.id}
                lessonId={lesson.id}
                title={lesson.content[locale].title}
                courseTitle={title}
              />
              <nav
                className="lesson-next-prev"
                aria-label={t('LearningPages.036')}
              >
                <Link href={path}>{t('LearningPages.038')}</Link>
                {course.lessons[
                  course.lessons.findIndex((l) => l.id === lesson.id) + 1
                ] && (
                  <Link
                    href={
                      path +
                      '/' +
                      course.lessons[
                        course.lessons.findIndex((l) => l.id === lesson.id) + 1
                      ].slug
                    }
                  >
                    {t('LearningPages.039')} →
                  </Link>
                )}
              </nav>
            </article>
          </div>
        </>
      ) : (
        !error && <p>{t('Academy.loading')}</p>
      )}
    </div>
  );
}
function AcademyWork({
  lesson,
  enabled,
  me,
  refresh,
}: {
  lesson: AcademyLesson;
  enabled: boolean;
  me: AcademyMe;
  refresh: () => Promise<void>;
}) {
  const { t, locale } = useTranslations();
  const saved = me.progress.find((p) => p.lessonId === lesson.id);
  const submission = me.submissions.find(
    (s) => s.assignmentId === lesson.assignment?.id,
  );
  const [answers, setAnswers] = useState<Record<string, number>>(
      saved?.answers.answers ?? {},
    ),
    [response, setResponse] = useState<Record<string, string>>(
      submission?.response ?? {},
    ),
    [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  useEffect(() => {
    setAnswers(saved?.answers.answers ?? {});
  }, [saved?.answers]);
  useEffect(() => {
    if (submission) setResponse(submission.response);
  }, [submission?.id]);
  async function quiz() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await api('/academy/lessons/' + lesson.id + '/quiz', {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      setNotice(result.passed ? 'Academy.quizPassed' : 'Academy.quizRetry');
      await refresh();
    } catch {
      setError('Academy.saveError');
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      let attachment;
      if (file) {
        if (
          file.size > 5 * 1024 * 1024 ||
          !['image/png', 'image/jpeg', 'application/pdf'].includes(file.type)
        )
          throw Error('file');
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = reject;
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.readAsDataURL(file);
        });
        attachment = { name: file.name, mime: file.type, base64 };
      }
      await api('/academy/lessons/' + lesson.id + '/submissions', {
        method: 'POST',
        body: JSON.stringify({ response, attachment }),
      });
      setNotice('Academy.submitted');
      await refresh();
    } catch {
      setError('Academy.submissionError');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section id="questions" className="lesson-section">
        <h2>{t('LessonQuestions.002')}</h2>
        <p>{t('Academy.quizNotice')}</p>
        {lesson.questions?.map((q) => (
          <fieldset
            className="lesson-question"
            key={q.id}
            disabled={!enabled || busy}
          >
            <legend>{q.prompt[locale]}</legend>
            <div className="question-options">
              {q.options[locale].map((option, i) => (
                <label key={i}>
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === i}
                    onChange={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <button
          className="button"
          disabled={
            !enabled ||
            busy ||
            lesson.questions?.some((q) => answers[q.id] === undefined)
          }
          onClick={quiz}
        >
          {t('Academy.checkQuiz')}
        </button>
        {saved?.answers.total !== undefined && (
          <p>
            {t('Academy.quizResult')}: {saved.answers.correct} /{' '}
            {saved.answers.total}
          </p>
        )}
      </section>
      {lesson.assignment && (
        <section className="lesson-section" id="practice">
          <h2>{t('LearningPages.031')}</h2>
          <p>{lesson.assignment.instructions[locale]}</p>
          {lesson.assignment.kind === 'CODE' && (
            <p className="academy-safety-note">{t('Academy.codeReviewOnly')}</p>
          )}
          <ul className="academy-rubric">
            {lesson.assignment.rubric.map((r) => (
              <li key={r.id}>
                {r.label[locale]} — {r.max}
              </li>
            ))}
          </ul>
          <form onSubmit={submit} className="academy-assignment">
            <fieldset disabled={!enabled || busy}>
              {lesson.assignment.fields.map((field) => (
                <label key={field.id}>
                  {field.label[locale]}
                  <textarea
                    required
                    minLength={10}
                    maxLength={30000}
                    rows={field.id === 'work' ? 8 : 3}
                    value={response[field.id] ?? ''}
                    onChange={(e) =>
                      setResponse((r) => ({ ...r, [field.id]: e.target.value }))
                    }
                    spellCheck={lesson.assignment?.kind !== 'CODE'}
                  />
                </label>
              ))}
              {lesson.assignment.kind === 'DESIGN' && (
                <label>
                  {t('Academy.attach')}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf"
                    required
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                  <small>{t('Academy.fileHelp')}</small>
                </label>
              )}
              <button className="button" type="submit">
                {t(busy ? 'Academy.saving' : 'Academy.submit')}
              </button>
            </fieldset>
          </form>
          {submission && (
            <aside className="academy-review">
              <strong>{t('Academy.status.' + submission.status)}</strong>
              {submission.fileName && (
                <p>
                  <a
                    href={'/api/academy/submissions/' + submission.id + '/file'}
                  >
                    {t('Academy.download')}: {submission.fileName}
                  </a>
                </p>
              )}
              {submission.feedback && <p>{submission.feedback}</p>}
              {submission.rubricScores && (
                <ul>
                  {lesson.assignment.rubric.map((r) => (
                    <li key={r.id}>
                      {r.label[locale]}: {submission.rubricScores?.[r.id]} /{' '}
                      {r.max}
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          )}
        </section>
      )}
      {notice && <p role="status">{t(notice)}</p>}
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      <p className="fine">{t('Academy.completionRule')}</p>
    </>
  );
}
