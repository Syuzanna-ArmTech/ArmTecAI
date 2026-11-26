'use client';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useTranslations } from '../LocaleProvider';
import './programming-tests.css';
export function ProgrammingQuizAdmin() {
  const { t, locale } = useTranslations();
  const [data, setData] = useState<any>(null),
    [json, setJson] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const load = () =>
    api('/admin/programming-tests')
      .then(setData)
      .catch(() => setMessage(t('Quiz.error')));
  useEffect(() => {
    void load();
  }, []);
  const edit = (q: any) => {
    const {
      id,
      languageSlug,
      topicId,
      difficulty,
      semanticKey,
      correctOptionId,
      content,
      active,
      verified,
    } = q;
    setJson(
      JSON.stringify(
        {
          id,
          languageSlug,
          topicId,
          difficulty,
          semanticKey,
          correctOptionId,
          content,
          active,
          verified,
        },
        null,
        2,
      ),
    );
    setMessage('');
  };
  return (
    <div className="programming-tests">
      <h1>{t('Quiz.admin')}</h1>
      <p>{t('Quiz.adminInstructions')}</p>
      <div className="test-admin">
        {message && (
          <p role="status" className="test-notice">
            {message}
          </p>
        )}
        <section>
          <button
            onClick={() => {
              if (data?.questions[0]) {
                const q = {
                  ...data.questions[0],
                  id: '',
                  semanticKey: '',
                  active: false,
                  verified: false,
                };
                edit(q);
              }
            }}
          >
            {t('Quiz.newQuestion')}
          </button>
          <div className="test-admin-list">
            {data?.questions.map((q: any) => (
              <button key={q.id} onClick={() => edit(q)}>
                {q.id} · {q.active ? t('Quiz.active') : t('Quiz.inactive')}
                <br />
                {t('Quiz.usage')}: {q.usage} · {t('Quiz.incorrect')}:{' '}
                {q.incorrect}
                {' · '}
                {t('Quiz.errorRate')}:{' '}
                {q.errorRate === null ? '—' : `${q.errorRate}%`}
              </button>
            ))}
          </div>
          {data?.nextCursor && (
            <button
              onClick={async () => {
                try {
                  const next = await api(
                    `/admin/programming-tests?after=${encodeURIComponent(data.nextCursor)}`,
                  );
                  setData({
                    ...next,
                    questions: [...data.questions, ...next.questions],
                  });
                } catch {
                  setMessage(t('Quiz.error'));
                }
              }}
            >
              {t('Quiz.next')}
            </button>
          )}
          <details>
            <summary>{t('Quiz.topics')}</summary>
            <ul>
              {data?.topics.map((topic: any) => (
                <li key={topic.id}>
                  <code>{topic.id}</code> — {topic.title[locale]}
                </li>
              ))}
            </ul>
          </details>
        </section>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            try {
              await api('/admin/programming-tests/question', {
                method: 'PUT',
                body: JSON.stringify(JSON.parse(json)),
              });
              setMessage(t('Quiz.saved'));
              await load();
            } catch {
              setMessage(t('Quiz.invalidQuestion'));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            {t('Quiz.questionJson')}
            <textarea
              required
              value={json}
              onChange={(e) => setJson(e.target.value)}
              spellCheck={false}
            />
          </label>
          <p>{t('Quiz.adminFields')}</p>
          <button className="button" disabled={busy || !json}>
            {t('Quiz.save')}
          </button>
        </form>
      </div>
    </div>
  );
}
