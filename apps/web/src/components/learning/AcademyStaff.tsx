'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from '../LocaleProvider';
import { api } from '../../lib/api';

// The staff editor exposes authored content only to server-authorized staff.
// Server schemas enforce all locales, valid quiz answers, assignment fields and rubrics.
export function AcademyStaff() {
  const { t, locale } = useTranslations();
  const [courses, setCourses] = useState<any[]>([]),
    [submissions, setSubmissions] = useState<any[]>([]),
    [progress, setProgress] = useState<any[]>([]),
    [selected, setSelected] = useState(''),
    [lessonId, setLessonId] = useState(''),
    [editor, setEditor] = useState(''),
    [courseEditor, setCourseEditor] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  async function load() {
    const [c, s, p] = await Promise.all([
      api('/teacher/academy'),
      api('/teacher/academy/submissions'),
      api('/teacher/academy/progress'),
    ]);
    setCourses(c);
    setSubmissions(s);
    setProgress(p);
    setSelected((current) => current || c[0]?.id || '');
  }
  useEffect(() => {
    load().catch(() => setError('Academy.loadError'));
  }, []);
  const course = courses.find((c) => c.id === selected);
  useEffect(() => {
    if (course) {
      setCourseEditor(
        JSON.stringify(
          { status: course.status, metadata: course.metadata },
          null,
          2,
        ),
      );
      setLessonId('');
      setEditor('');
    }
  }, [selected, courses]);
  function editLesson(id: string) {
    setLessonId(id);
    const l = course?.lessons.find((item: any) => item.id === id);
    if (!l) return;
    setEditor(
      JSON.stringify(
        {
          slug: l.slug,
          sortOrder: l.sortOrder,
          estimatedMinutes: l.estimatedMinutes,
          status: l.status,
          content: l.content,
          questions: l.questions.map(
            ({
              sortOrder,
              prompt,
              options,
              correctOption,
              explanation,
            }: any) => ({
              sortOrder,
              prompt,
              options,
              correctOption,
              explanation,
            }),
          ),
          assignment: l.assignment && {
            kind: l.assignment.kind,
            instructions: l.assignment.instructions,
            fields: l.assignment.fields,
            rubric: l.assignment.rubric,
          },
        },
        null,
        2,
      ),
    );
  }
  async function save(kind: 'course' | 'lesson' | 'new') {
    if (busy || !course) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = JSON.parse(kind === 'course' ? courseEditor : editor);
      if (kind === 'new') data.status = 'DRAFT';
      await api(
        kind === 'course'
          ? '/teacher/academy/courses/' + course.id
          : kind === 'new'
            ? '/teacher/academy/courses/' + course.id + '/lessons'
            : '/teacher/academy/lessons/' + lessonId,
        {
          method: kind === 'course' ? 'PATCH' : kind === 'new' ? 'POST' : 'PUT',
          body: JSON.stringify(data),
        },
      );
      await load();
      setNotice('Academy.saved');
    } catch {
      setError('Academy.editorError');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="academy-staff">
      <h1>{t('Academy.staff')}</h1>
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
      {notice && <p role="status">{t(notice)}</p>}
      <label>
        {t('Academy.selectCourse')}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.metadata.title?.[locale] ?? c.title}
            </option>
          ))}
        </select>
      </label>
      {course && (
        <>
          <details>
            <summary>{t('Academy.editCourse')}</summary>
            <label>
              {t('Academy.localizedEditor')}
              <textarea
                rows={16}
                value={courseEditor}
                onChange={(e) => setCourseEditor(e.target.value)}
              />
            </label>
            <button
              className="button"
              disabled={busy}
              onClick={() => save('course')}
            >
              {t('Academy.save')}
            </button>
          </details>
          <section>
            <h2>{t('LearningPages.010')}</h2>
            <label>
              {t('Academy.selectLesson')}
              <select
                value={lessonId}
                onChange={(e) => editLesson(e.target.value)}
              >
                <option value="">{t('Academy.selectLesson')}</option>
                {course.lessons.map((l: any) => (
                  <option key={l.id} value={l.id}>
                    {l.content[locale].title} · {l.status}
                  </option>
                ))}
              </select>
            </label>
            {editor && (
              <>
                <p>{t('Academy.editorHelp')}</p>
                <label>
                  {t('Academy.localizedEditor')}
                  <textarea
                    className="academy-json-editor"
                    rows={24}
                    value={editor}
                    onChange={(e) => setEditor(e.target.value)}
                  />
                </label>
                <div className="academy-editor-actions">
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() => save('lesson')}
                  >
                    {t('Academy.save')}
                  </button>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => save('new')}
                  >
                    {t('Academy.createDraft')}
                  </button>
                </div>
              </>
            )}
          </section>
        </>
      )}
      <section>
        <h2>{t('Academy.reviewQueue')}</h2>
        {submissions.length === 0 && <p>{t('Academy.noSubmissions')}</p>}
        {submissions.map((s) => (
          <ReviewSubmission key={s.id} submission={s} onSaved={load} />
        ))}
      </section>
      <section>
        <h2>{t('Academy.studentProgress')}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('Academy.learner')}</th>
                <th>{t('Academy.selectCourse')}</th>
                <th>{t('Academy.progress')}</th>
              </tr>
            </thead>
            <tbody>
              {progress.map((p: any) => (
                <tr key={p.userId + p.courseId}>
                  <td>{p.name}</td>
                  <td>{p.metadata.title?.[locale] ?? '—'}</td>
                  <td>
                    {p.completed} / {p.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
function ReviewSubmission({
  submission: s,
  onSaved,
}: {
  submission: any;
  onSaved: () => Promise<void>;
}) {
  const { t, locale } = useTranslations();
  const [feedback, setFeedback] = useState(s.feedback ?? ''),
    [scores, setScores] = useState<Record<string, number>>(
      s.rubricScores ?? {},
    ),
    [status, setStatus] = useState(
      s.status === 'APPROVED' ? 'APPROVED' : 'REVISION',
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api('/teacher/academy/submissions/' + s.id + '/review', {
        method: 'POST',
        body: JSON.stringify({ feedback, status, rubricScores: scores }),
      });
      await onSaved();
    } catch {
      setError('Academy.saveError');
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="academy-review">
      <h3>{s.assignment.lesson.content[locale].title}</h3>
      <p>
        {s.user.firstName} {s.user.lastName} · {t('Academy.status.' + s.status)}
      </p>
      {s.assignment.fields.map((f: any) => (
        <div key={f.id}>
          <strong>{f.label[locale]}</strong>
          <pre>{s.response[f.id]}</pre>
        </div>
      ))}
      {s.fileName && (
        <a href={'/api/academy/submissions/' + s.id + '/file'}>
          {t('Academy.download')}: {s.fileName}
        </a>
      )}
      <form className="academy-assignment" onSubmit={submit}>
        <fieldset disabled={busy}>
          {s.assignment.rubric.map((r: any) => (
            <label key={r.id}>
              {r.label[locale]} (0–{r.max})
              <input
                type="number"
                min={0}
                max={r.max}
                required
                value={scores[r.id] ?? ''}
                onChange={(e) =>
                  setScores((v) => ({ ...v, [r.id]: Number(e.target.value) }))
                }
              />
            </label>
          ))}
          <label>
            {t('Academy.feedback')}
            <textarea
              required
              minLength={10}
              maxLength={5000}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </label>
          <label>
            {t('Academy.decision')}
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="REVISION">{t('Academy.status.REVISION')}</option>
              <option value="APPROVED">{t('Academy.status.APPROVED')}</option>
            </select>
          </label>
          <button className="button">{t('Academy.saveReview')}</button>
        </fieldset>
      </form>
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
    </article>
  );
}
