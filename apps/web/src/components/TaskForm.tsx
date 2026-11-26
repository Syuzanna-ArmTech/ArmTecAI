'use client';
import { useTranslations } from './LocaleProvider';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { ContentLanguageNotice } from './LocaleProvider';
export function TaskForm({ taskId }: { taskId?: string }) {
  const { t, text } = useTranslations();
  const [topics, setTopics] = useState<any[]>([]),
    [content, setContent] = useState<any>(null),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/teacher/topics')
      .then(setTopics)
      .catch((e) => setMessage(e.message));
    if (taskId)
      api('/teacher/tasks/' + taskId)
        .then((t) => {
          const v = t.versions[0];
          setContent({ ...v, topicId: t.topicId });
        })
        .catch((e) => setMessage(e.message));
  }, [taskId]);
  if (taskId && !content)
    return <p className="notice">{text(message || t('CourseProgress.001'))}</p>;
  return (
    <>
      {taskId && <ContentLanguageNotice />}
      <h1>{text(taskId ? t('TaskForm.001') : t('DataView.046'))}</h1>
      <p className="notice">{t('TaskForm.002')}</p>
      <form
        key={content?.id ?? 'new'}
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          try {
            const body = {
              title: fields.title,
              statement: fields.statement,
              objective: fields.objective,
              difficulty: Number(fields.difficulty),
              starterCode: fields.starterCode,
              referenceSolution: fields.referenceSolution,
              tags: [],
              hintPlan: [fields.hint1, fields.hint2, fields.hint3],
              examples: JSON.parse(String(fields.examples)),
              tests: JSON.parse(String(fields.tests)),
            };
            const result = await api(
              taskId
                ? '/teacher/tasks/' + taskId + '/versions'
                : '/teacher/tasks',
              {
                method: 'POST',
                body: JSON.stringify(
                  taskId ? body : { topicId: fields.topicId, content: body },
                ),
              },
            );
            setMessage(t('TaskForm.003') + (result.version ?? 1));
          } catch (e) {
            setMessage(
              e instanceof SyntaxError
                ? t('validation.json')
                : (e as Error).message,
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {!taskId && (
          <label>
            {t('TaskForm.004')}
            <select name="topicId" required>
              <option value="">{t('TaskForm.005')}</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {text(t.title)}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t('TaskForm.006')}
          <input
            name="title"
            required
            minLength={3}
            maxLength={160}
            defaultValue={content?.title}
          />
        </label>
        <label>
          {t('TaskForm.007')}
          <textarea
            name="statement"
            required
            minLength={20}
            rows={5}
            defaultValue={content?.statement}
          />
        </label>
        <label>
          {t('TaskForm.008')}
          <input name="objective" required defaultValue={content?.objective} />
        </label>
        <label>
          {t('TaskForm.009')}
          <select name="difficulty" defaultValue={content?.difficulty ?? 1}>
            {[1, 2, 3].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          {t('LearningPages.032')}
          <textarea
            name="starterCode"
            rows={5}
            required
            defaultValue={
              content?.starterCode ?? 'function solve(input) {\n\n}'
            }
          />
        </label>
        <label>
          {t('TaskForm.010')}
          <textarea
            name="examples"
            rows={4}
            required
            defaultValue={JSON.stringify(
              content?.examples ?? [{ input: 2, output: 4 }],
              null,
              2,
            )}
          />
        </label>
        <label>
          {t('TaskForm.011')}
          <textarea
            name="tests"
            rows={8}
            required
            defaultValue={JSON.stringify(
              content?.tests?.map((t: any) => ({
                visibility: t.visibility,
                input: t.input,
                expected: t.expected,
                weight: t.weight,
              })) ?? [
                { visibility: 'PUBLIC', input: 2, expected: 4, weight: 1 },
                { visibility: 'HIDDEN', input: 0, expected: 0, weight: 2 },
              ],
              null,
              2,
            )}
          />
        </label>
        <label>
          {t('TaskForm.012')}
          <textarea
            name="referenceSolution"
            required
            rows={6}
            defaultValue={content?.referenceSolution}
          />
        </label>
        {[1, 2, 3].map((n) => (
          <label key={n}>
            {t('TaskForm.013')}
            {n}
            <textarea
              name={'hint' + n}
              required
              minLength={10}
              defaultValue={content?.hintPlan[n - 1]}
            />
          </label>
        ))}
        <button disabled={busy} className="button">
          {text(busy ? t('TaskForm.014') : t('TaskForm.015'))}
        </button>
        <p role="status">{text(message)}</p>
      </form>
    </>
  );
}
