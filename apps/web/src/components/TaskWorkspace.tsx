'use client';
import { useTranslations, LocalizedText } from './LocaleProvider';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { ContentLanguageNotice } from './LocaleProvider';
import { localizeContent } from '../lib/content-localization';

const CodeMirror = dynamic(() => import('./CodeEditor'), {
  ssr: false,
  loading: () => (
    <p className="loading">
      <LocalizedText value={'Խմբագրիչը բեռնվում է…'} />
    </p>
  ),
});
export function TaskWorkspace({ taskId }: { taskId: string }) {
  const { t, text, locale } = useTranslations();
  const [task, setTask] = useState<any>(null),
    [code, setCode] = useState(''),
    [state, setState] = useState(t('CourseProgress.001')),
    [error, setError] = useState(''),
    [result, setResult] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(true),
    [recovery, setRecovery] = useState<string | null>(null);
  const revision = useRef(0),
    ready = useRef(false),
    conflict = useRef(false);
  useEffect(() => {
    let alive = true;
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    on();
    Promise.all([
      api('/tasks/' + taskId),
      api('/tasks/' + taskId + '/draft'),
      api('/me'),
    ])
      .then(([t, d, u]) => {
        if (!alive) return;
        setTask({ ...t, userId: u.id });
        setCode(d?.code ?? t.starterCode);
        revision.current = d?.revision ?? 0;
        try {
          const local = localStorage.getItem('armtec:' + u.id + ':' + t.id);
          if (local && local !== (d?.code ?? t.starterCode)) setRecovery(local);
        } catch {
          // Browser storage may be disabled; server drafts remain available.
        }
        ready.current = true;
        setState(d ? t('TaskWorkspace.001') : t('TaskWorkspace.002'));
      })
      .catch((e) => setError(e.message));
    return () => {
      alive = false;
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
      ready.current = false;
    };
  }, [taskId]);
  useEffect(() => {
    if (!task || !ready.current || conflict.current) return;
    try {
      localStorage.setItem('armtec:' + task.userId + ':' + task.id, code);
    } catch {
      // A browser storage failure must not prevent the server autosave attempt.
    }
    if (!online) {
      setState(t('TaskWorkspace.003'));
      return;
    }
    const timer = setTimeout(async () => {
      setState(t('TaskForm.014'));
      try {
        const saved = await api('/tasks/' + taskId + '/draft', {
          method: 'PUT',
          body: JSON.stringify({
            code,
            taskVersionId: task.id,
            revision: revision.current,
          }),
        });
        revision.current = saved.revision;
        setState(t('TaskWorkspace.001'));
      } catch (e) {
        conflict.current = true;
        setError((e as Error).message);
        setState(t('TaskWorkspace.005'));
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [code, task, taskId, online]);
  async function execute(mode: string) {
    setBusy(true);
    setError('');
    try {
      const job = await api('/tasks/' + taskId + '/' + mode, {
        method: 'POST',
        body: JSON.stringify({
          code,
          taskVersionId: task.id,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      setResult(await api('/submissions/' + job.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const localized = task ? localizeContent('taskVersion', task, locale) : null;
  const displayTask = localized?.value;
  if (!task)
    return error ? (
      <p role="alert" className="error">
        {text(error)}
      </p>
    ) : (
      <p className="loading">{t('TaskWorkspace.006')}</p>
    );
  return (
    <>
      {!localized?.translated && <ContentLanguageNotice />}
      <div className="breadcrumb">
        <a href="/learn/courses">{t('page.001')}</a>
        <span> / </span>
        <span>{text(displayTask.title)}</span>
      </div>
      <h1>{text(displayTask.title)}</h1>
      <span className="badge">
        {t('TaskWorkspace.007')}
        {task.difficulty} / 3
      </span>
      <p className="task-statement">{text(displayTask.statement)}</p>
      <p className="fine">
        {t('TaskWorkspace.008')}
        {text(displayTask.objective)}
      </p>
      <div className="workspace-grid">
        <div>
          <div className="card">
            <h2>{t('LearningPages.027')}</h2>
            <pre className="code-example">
              {JSON.stringify(task.examples, null, 2)}
            </pre>
            <h2>{t('TaskWorkspace.009')}</h2>
            {recovery !== null && (
              <div className="notice">
                {t('TaskWorkspace.010')}
                {text(' ')}
                <button
                  className="text-button"
                  onClick={() => {
                    setCode(recovery);
                    setRecovery(null);
                  }}
                >
                  {t('TaskWorkspace.011')}
                </button>
                {text(' ')}
                <button
                  className="text-button"
                  onClick={() => setRecovery(null)}
                >
                  {t('TaskWorkspace.012')}
                </button>
              </div>
            )}
            <div className="editor-shell">
              <CodeMirror value={code} onChange={setCode} />
            </div>
            <div className="editor-tools">
              <span className="save-state" role="status">
                {text(state)}
              </span>
              <div className="hero-actions">
                <button
                  className="button secondary"
                  disabled={busy || !online}
                  onClick={() => execute('run')}
                >
                  {t('HeroInteractiveEditor.007')}
                </button>
                <button
                  className="button"
                  disabled={busy || !online}
                  onClick={() => execute('submit')}
                >
                  {text(busy ? t('TaskWorkspace.013') : t('TaskWorkspace.014'))}
                </button>
              </div>
            </div>
            <p className="fine">{t('TaskWorkspace.015')}</p>
            {!online && <p className="notice">{t('TaskWorkspace.016')}</p>}
            {error && (
              <p role="alert" className="error">
                {text(error)}
                {conflict.current && t('TaskWorkspace.004')}
              </p>
            )}
          </div>
        </div>
        <div>
          <section className="card">
            <h2>{t('TaskWorkspace.017')}</h2>
            {!result ? (
              <p>{t('TaskWorkspace.018')}</p>
            ) : (
              <>
                <p role="status" className="notice">
                  {t('status.' + result.status)}
                </p>
                {result.status === 'UNAVAILABLE' && (
                  <p>{t('TaskWorkspace.019')}</p>
                )}
                {result.score !== null && (
                  <p>
                    {t('TaskWorkspace.020')}
                    {result.score} / 100
                  </p>
                )}
                {result.publicResults.map((r: any) => (
                  <p key={r.testId}>
                    {text(
                      r.passed
                        ? t('TaskWorkspace.021')
                        : t('TaskWorkspace.022'),
                    )}{' '}
                    · {text(r.durationMs)} {t('TaskWorkspace.023')}
                  </p>
                ))}
                {result.status !== 'UNAVAILABLE' && (
                  <p>
                    {t('TaskWorkspace.024')}
                    {text(result.hiddenSummary.passed)} /{text(' ')}
                    {text(result.hiddenSummary.total)}
                  </p>
                )}
              </>
            )}
          </section>
          <section className="card" style={{ marginTop: 20 }}>
            <h2>{t('TaskWorkspace.025')}</h2>
            <p className="fine">{t('TaskWorkspace.026')}</p>
            {result?.hints.map((hint: any) => (
              <div className="hint-item" key={hint.id}>
                <strong>
                  {t('TaskForm.013')}
                  {hint.level}
                </strong>
                <p>{text(hint.text)}</p>
                <span>{t('TaskWorkspace.027')}</span>
                {[true, false].map((v) => (
                  <button
                    key={String(v)}
                    className="text-button"
                    onClick={async () => {
                      try {
                        await api('/hints/' + hint.id + '/feedback', {
                          method: 'POST',
                          body: JSON.stringify({ helpful: v }),
                        });
                        setState(t('TaskWorkspace.028'));
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    {text(v ? t('TaskWorkspace.029') : t('TaskWorkspace.030'))}
                  </button>
                ))}
              </div>
            ))}
            <button
              className="button secondary"
              disabled={!result || busy || result.hints.length >= 3}
              onClick={async () => {
                setBusy(true);
                try {
                  await api('/submissions/' + result.id + '/hints', {
                    method: 'POST',
                    body: JSON.stringify({ level: result.hints.length + 1 }),
                  });
                  setResult(await api('/submissions/' + result.id));
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {text(
                result?.hints.length >= 3
                  ? t('TaskWorkspace.031')
                  : t('TaskWorkspace.032'),
              )}
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
