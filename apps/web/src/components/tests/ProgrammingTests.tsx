'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError } from '../../lib/api';
import { useTranslations } from '../LocaleProvider';
import './programming-tests.css';
type Option = { id: string; text: string };
type Question = {
  id: string;
  position: number;
  topicId: string;
  difficulty: number;
  prompt: string;
  code: string;
  options: Option[];
  selectedOptionId: string | null;
  correctOptionId?: string;
  explanation?: string;
  state?: string;
  translationFallback: boolean;
};
type Attempt = {
  id: string;
  languageSlug: string;
  status: string;
  serverNow: string;
  expiresAt: string;
  startedAt: string;
  finishedAt: string;
  score: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  timeUsed: number;
  questions: Question[];
};
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0')}`;
function Code({ value }: { value: string }) {
  // Token coloring only: code is text, never evaluated or injected as HTML.
  return (
    <pre className="test-code">
      <code>
        {value
          .split(
            /(\b(?:const|let|var|function|return|if|for|while|async|await|true|false|null|undefined|new|throw|try|catch)\b|"[^"\n]*"|\b\d+\b)/g,
          )
          .map((token, index) => (
            <span
              key={index}
              className={
                /^(const|let|var|function|return|if|for|while|async|await|new|throw|try|catch)$/.test(
                  token,
                )
                  ? 'test-token-keyword'
                  : /^"|^\d|^(true|false|null|undefined)$/.test(token)
                    ? 'test-token-value'
                    : undefined
              }
            >
              {token}
            </span>
          ))}
      </code>
    </pre>
  );
}
export function ProgrammingTests({
  segments,
  unavailable = false,
}: {
  segments: string[];
  unavailable?: boolean;
}) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const [catalog, setCatalog] = useState<any>(null),
    [stats, setStats] = useState<any>(null),
    [attempt, setAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [index, setIndex] = useState(0),
    [remaining, setRemaining] = useState(300),
    [filter, setFilter] = useState('all'),
    [chartIndex, setChartIndex] = useState(0);
  const mutation = useRef(false),
    timeOffset = useRef(0),
    latest = useRef<Attempt | null>(null);
  const finishBackoff = useRef({ count: 0, next: 0 });
  const mode =
    segments.length === 0
      ? 'catalog'
      : segments[0] === 'statistics'
        ? 'statistics'
        : segments[0] === 'results'
          ? 'results'
          : 'quiz';
  const root = '/programming-tests';
  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) router.push('/login');
      setError(t('Quiz.error'));
    },
    [router, t],
  );
  const receive = useCallback(
    (a: Attempt) => {
      latest.current = a;
      setAttempt(a);
      timeOffset.current = new Date(a.serverNow).getTime() - Date.now();
      if (a.status === 'FINISHED' && mode === 'quiz')
        router.replace(`/tests/results/${a.id}`);
    },
    [mode, router],
  );
  useEffect(() => {
    let live = true;
    setError('');
    if (unavailable) {
      setError(t('Quiz.error'));
      return;
    }
    const load = async () => {
      if (mode === 'catalog') {
        const data = await api(`${root}/languages?locale=${locale}`);
        if (live) setCatalog(data);
      } else if (mode === 'statistics') {
        const data = await api(`${root}/statistics?locale=${locale}`);
        if (live) setStats(data);
      } else if (mode === 'results') {
        const data = await api(
          `${root}/attempts/${segments[1]}?locale=${locale}`,
        );
        if (live) {
          if (data.status !== 'FINISHED')
            router.replace(
              `/tests/${data.languageSlug}/quiz?attempt=${data.id}`,
            );
          receive(data);
        }
      } else {
        const id = new URLSearchParams(window.location.search).get('attempt');
        const data = await api(
          id
            ? `${root}/attempts/${encodeURIComponent(id)}?locale=${locale}`
            : `${root}/start?locale=${locale}`,
          id
            ? {}
            : {
                method: 'POST',
                body: JSON.stringify({ languageSlug: segments[0] }),
              },
        );
        if (live) {
          receive(data);
          if (data.status === 'ACTIVE' && !id)
            router.replace(
              `/tests/${data.languageSlug}/quiz?attempt=${data.id}`,
            );
        }
      }
    };
    void load().catch((e) => {
      if (live) handleError(e);
    });
    return () => {
      live = false;
    };
  }, [
    mode,
    segments.join('/'),
    locale,
    unavailable,
    receive,
    router,
    t,
    handleError,
  ]);
  const finish = useCallback(
    async (automatic = false) => {
      const current = latest.current;
      if (!current || mutation.current || current.status !== 'ACTIVE') return;
      if (
        automatic &&
        (finishBackoff.current.count >= 4 ||
          Date.now() < finishBackoff.current.next)
      )
        return;
      if (automatic) {
        finishBackoff.current.count++;
        finishBackoff.current.next =
          Date.now() + 1000 * 2 ** finishBackoff.current.count;
      }
      mutation.current = true;
      setBusy(true);
      setError('');
      try {
        receive(
          await api(`${root}/attempts/${current.id}/finish?locale=${locale}`, {
            method: 'POST',
            body: '{}',
          }),
        );
      } catch (e) {
        handleError(e);
      } finally {
        mutation.current = false;
        setBusy(false);
      }
    },
    [locale, receive, handleError],
  );
  useEffect(() => {
    if (mode !== 'quiz' || !attempt || attempt.status !== 'ACTIVE') return;
    const tick = () => {
      const seconds = Math.max(
        0,
        Math.ceil(
          (new Date(attempt.expiresAt).getTime() -
            Date.now() -
            timeOffset.current) /
            1000,
        ),
      );
      setRemaining(seconds);
      if (seconds === 0) void finish(true);
    };
    tick();
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [attempt?.id, attempt?.status, attempt?.expiresAt, mode, finish]);
  const start = async (languageSlug: string) => {
    if (mutation.current) return;
    mutation.current = true;
    setBusy(true);
    setError('');
    try {
      const a = await api(`${root}/start?locale=${locale}`, {
        method: 'POST',
        body: JSON.stringify({ languageSlug }),
      });
      router.push(`/tests/${a.languageSlug}/quiz?attempt=${a.id}`);
    } catch (e) {
      handleError(e);
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  };
  const answer = async (q: Question, optionId: string) => {
    if (mutation.current || !attempt || remaining === 0) return;
    mutation.current = true;
    setBusy(true);
    setError('');
    try {
      receive(
        await api(`${root}/attempts/${attempt.id}/answer?locale=${locale}`, {
          method: 'PUT',
          body: JSON.stringify({ itemId: q.id, optionId }),
        }),
      );
    } catch (e) {
      handleError(e);
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="container programming-tests">
      <div className="tests-top-links">
        <Link href="/tests">{t('Quiz.nav')}</Link>
        <Link href="/tests/statistics">{t('Quiz.statistics')}</Link>
      </div>
      {error && (
        <p role="alert" className="test-notice test-error">
          {error}{' '}
          <button onClick={() => window.location.reload()}>
            {t('Quiz.retry')}
          </button>
        </p>
      )}
      {mode === 'catalog' && (
        <>
          <div className="test-page-intro">
            <span className="test-eyebrow">ARMTEC / {t('Quiz.nav')}</span>
            <h1>{t('Quiz.title')}</h1>
            <p>{t('Quiz.subtitle')}</p>
          </div>
          {!catalog && !error && <p role="status">{t('Quiz.loading')}</p>}
          {catalog?.active && (
            <p className="test-notice">
              <Link
                href={`/tests/${catalog.active.languageSlug}/quiz?attempt=${catalog.active.id}`}
              >
                {t('Quiz.resume')}
              </Link>
            </p>
          )}
          <div className="test-language-grid">
            {catalog?.languages.map((language: any) => (
              <article className="test-language-card" key={language.slug}>
                <div className="test-language-visual" aria-hidden="true">
                  <span>
                    {language.name === 'JavaScript'
                      ? 'JS'
                      : language.name.slice(0, 2)}
                  </span>
                  <i />
                  <b>{'{ }'}</b>
                </div>
                <div className="test-language-copy">
                  <h2>{language.name}</h2>
                  <p>{language.description}</p>
                  <div className="test-chips">
                    <span>
                      {t('Quiz.completed')}: {language.completed}
                    </span>
                    <span>
                      {t('Quiz.best')}:{' '}
                      {language.best === null ? '—' : `${language.best}/10`}
                    </span>
                    <span>10 {t('Quiz.questions')} · 05:00</span>
                  </div>
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() => void start(language.slug)}
                  >
                    {t('Quiz.start')} →
                  </button>
                </div>
              </article>
            ))}
          </div>
          {catalog?.languages.length === 0 && (
            <p className="test-notice">{t('Quiz.noBank')}</p>
          )}
          <p className="test-footnote">{t('Quiz.bankNote')}</p>
        </>
      )}
      {mode === 'quiz' &&
        (!attempt ? (
          <p role="status">{t('Quiz.loading')}</p>
        ) : (
          attempt.status === 'ACTIVE' &&
          (() => {
            const q = attempt.questions[index];
            return (
              <>
                <div className="test-quiz-heading">
                  <div>
                    <span className="test-eyebrow">{attempt.languageSlug}</span>
                    <h1>
                      {t('Quiz.question')} {index + 1}/10
                    </h1>
                  </div>
                  <div
                    className={`test-timer ${remaining < 60 ? 'is-urgent' : ''}`}
                    role="timer"
                    aria-label={t('Quiz.remaining')}
                  >
                    {clock(remaining)}
                  </div>
                  <Link href="/tests">{t('Quiz.exit')}</Link>
                </div>
                <progress
                  className="test-time-progress"
                  max="300"
                  value={remaining}
                  aria-label={t('Quiz.remaining')}
                />
                <div
                  className="test-question-jumps"
                  aria-label={t('Quiz.questions')}
                >
                  {attempt.questions.map((item, i) => (
                    <button
                      key={item.id}
                      className={
                        i === index
                          ? 'is-current'
                          : item.selectedOptionId
                            ? 'is-answered'
                            : ''
                      }
                      onClick={() => setIndex(i)}
                      aria-label={`${t('Quiz.question')} ${i + 1}`}
                      aria-current={i === index ? 'step' : undefined}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <section
                  className="test-question-card"
                  aria-labelledby="test-question-title"
                >
                  <h2 id="test-question-title">{q.prompt}</h2>
                  {q.translationFallback && (
                    <p className="test-notice">
                      {t('Quiz.translationFallback')}
                    </p>
                  )}
                  {q.code && <Code value={q.code} />}
                  <fieldset
                    className="test-options"
                    disabled={busy || remaining === 0}
                  >
                    <legend>{t('Quiz.selectOne')}</legend>
                    {q.options.map((option, i) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={q.selectedOptionId === option.id}
                        onClick={() => void answer(q, option.id)}
                      >
                        <span>{String.fromCharCode(65 + i)}</span>
                        <code>{option.text}</code>
                      </button>
                    ))}
                  </fieldset>
                </section>
                <div className="test-navigation">
                  <button
                    disabled={index === 0 || busy}
                    onClick={() => setIndex((i) => i - 1)}
                  >
                    {t('Quiz.previous')}
                  </button>
                  <button
                    disabled={index === 9 || busy}
                    onClick={() => setIndex((i) => i + 1)}
                  >
                    {t('Quiz.next')}
                  </button>
                  <button
                    className="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(t('Quiz.finishConfirm')))
                        void finish();
                    }}
                  >
                    {t('Quiz.finish')}
                  </button>
                </div>
                <p role="status">{busy ? t('Quiz.saving') : t('Quiz.saved')}</p>
              </>
            );
          })()
        ))}
      {mode === 'results' && attempt?.status === 'FINISHED' && (
        <>
          <section className="test-result-hero">
            <div className="test-score" aria-label={`${attempt.score}/10`}>
              <strong>
                {attempt.score}
                <small>/10</small>
              </strong>
              <span>{attempt.score * 10}%</span>
            </div>
            <div>
              <span className="test-eyebrow">{attempt.languageSlug}</span>
              <h1>
                {t(
                  `Quiz.feedback${attempt.score >= 9 ? 3 : attempt.score >= 7 ? 2 : attempt.score >= 5 ? 1 : 0}`,
                )}
              </h1>
              <p>
                {t('Quiz.correct')}: {attempt.correct} · {t('Quiz.incorrect')}:{' '}
                {attempt.incorrect} · {t('Quiz.unanswered')}:{' '}
                {attempt.unanswered}
              </p>
              <p>
                {clock(attempt.timeUsed)} ·{' '}
                {new Date(attempt.finishedAt).toLocaleString(locale)}
              </p>
              <div className="test-result-actions">
                <a className="button" href="#test-review">
                  {t('Quiz.review')}
                </a>
                <button
                  disabled={busy}
                  onClick={() => void start(attempt.languageSlug)}
                >
                  {t('Quiz.again')}
                </button>
                <Link href="/tests/statistics">{t('Quiz.statistics')}</Link>
              </div>
            </div>
          </section>
          <section id="test-review" className="test-review">
            <h2>{t('Quiz.review')}</h2>
            {attempt.questions.map((q, i) => (
              <article className={`test-review-card is-${q.state}`} key={q.id}>
                <span className="test-state">
                  {i + 1}. {t(`Quiz.${q.state}`)}
                </span>
                <h3>{q.prompt}</h3>
                {q.code && <Code value={q.code} />}
                <dl>
                  <dt>{t('Quiz.yourAnswer')}</dt>
                  <dd>
                    <code>
                      {q.options.find((o) => o.id === q.selectedOptionId)
                        ?.text ?? t('Quiz.unanswered')}
                    </code>
                  </dd>
                  <dt>{t('Quiz.rightAnswer')}</dt>
                  <dd>
                    <code>
                      {q.options.find((o) => o.id === q.correctOptionId)?.text}
                    </code>
                  </dd>
                </dl>
                {q.translationFallback && (
                  <p className="test-notice">{t('Quiz.translationFallback')}</p>
                )}
                <p>{q.explanation}</p>
              </article>
            ))}
          </section>
        </>
      )}
      {mode === 'statistics' &&
        stats &&
        (() => {
          const history = stats.history.filter(
              (a: any) => filter === 'all' || a.languageSlug === filter,
            ),
            topics = stats.topics.filter(
              (a: any) => filter === 'all' || a.languageSlug === filter,
            );
          const selected =
            history[Math.min(chartIndex, Math.max(0, history.length - 1))];
          return (
            <>
              <h1>{t('Quiz.statistics')}</h1>
              <div className="test-stat-grid">
                {[
                  ['total', 'completed'],
                  ['average', 'average'],
                  ['best', 'best'],
                  ['correct', 'correct'],
                  ['incorrect', 'incorrect'],
                  ['unanswered', 'unanswered'],
                  ['averageTime', 'averageTime'],
                ].map(([key, label]) => (
                  <div className="test-stat" key={key}>
                    <span>{t(`Quiz.${label}`)}</span>
                    <strong>
                      {stats.summary[key] === null
                        ? '—'
                        : key === 'averageTime'
                          ? clock(Math.round(stats.summary[key]))
                          : Number(stats.summary[key]).toFixed(
                              key === 'average' ? 1 : 0,
                            )}
                    </strong>
                  </div>
                ))}
              </div>
              <label className="test-filter">
                {t('Quiz.language')}
                <select
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setChartIndex(0);
                  }}
                >
                  <option value="all">{t('Quiz.all')}</option>
                  {stats.byLanguage.map((row: any) => (
                    <option key={row.languageSlug} value={row.languageSlug}>
                      {row.languageSlug}
                    </option>
                  ))}
                </select>
              </label>
              {history.length === 0 ? (
                <p className="test-notice">{t('Quiz.empty')}</p>
              ) : (
                <section className="test-chart-panel">
                  <h2>{t('Quiz.progress')}</h2>
                  <svg
                    viewBox="0 0 700 240"
                    role="img"
                    aria-label={t('Quiz.chartLabel')}
                  >
                    <path d="M40 15v190h640" fill="none" stroke="#b6c9e5" />
                    {[0, 5, 10].map((n) => (
                      <g key={n}>
                        <text
                          x="5"
                          y={209 - n * 18}
                          fontSize="13"
                          fill="#152039"
                        >
                          {n}
                        </text>
                        <path d={`M40 ${205 - n * 18}H680`} stroke="#dce6f5" />
                      </g>
                    ))}
                    <polyline
                      points={history
                        .map(
                          (a: any, i: number) =>
                            `${40 + (history.length === 1 ? 0 : (i / (history.length - 1)) * 620)},${205 - a.score * 18}`,
                        )
                        .join(' ')}
                      fill="none"
                      stroke="#3983f0"
                      strokeWidth="3"
                    />
                    {history.map((a: any, i: number) => (
                      <circle
                        key={a.id}
                        tabIndex={0}
                        role="button"
                        aria-label={`${i + 1}: ${a.score}/10`}
                        onFocus={() => setChartIndex(i)}
                        onMouseEnter={() => setChartIndex(i)}
                        onClick={() => setChartIndex(i)}
                        cx={
                          40 +
                          (history.length === 1
                            ? 0
                            : (i / (history.length - 1)) * 620)
                        }
                        cy={205 - a.score * 18}
                        r={selected?.id === a.id ? 7 : 5}
                        fill="#ff881f"
                      />
                    ))}
                    <text x="320" y="232" fontSize="13" fill="#152039">
                      {t('Quiz.attemptNumber')}
                    </text>
                  </svg>
                  <p role="status">
                    {selected &&
                      `${new Date(selected.finishedAt).toLocaleString(locale)} · ${selected.score}/10`}
                  </p>
                </section>
              )}
              <div className="test-stat-grid">
                {stats.byLanguage.map((row: any) => (
                  <div className="test-stat" key={row.languageSlug}>
                    <h3>{row.languageSlug}</h3>
                    <p>
                      {t('Quiz.completed')}: {row.total}
                    </p>
                    <p>
                      {t('Quiz.average')}: {row.average.toFixed(1)}/10
                    </p>
                    <p>
                      {t('Quiz.best')}: {row.best}/10 · {t('Quiz.latest')}:{' '}
                      {row.latest}/10
                    </p>
                  </div>
                ))}
              </div>
              <h2>{t('Quiz.topics')}</h2>
              <div className="test-topic-grid">
                {topics.map((topic: any) => (
                  <article className="test-stat" key={topic.id}>
                    <h3>{topic.title}</h3>
                    <strong>
                      {topic.accuracy === null ? '—' : `${topic.accuracy}%`}
                    </strong>
                    <p>
                      {t('Quiz.answered')}: {topic.answered} ·{' '}
                      {t('Quiz.unanswered')}: {topic.unanswered}
                    </p>
                    <progress max="100" value={topic.accuracy ?? 0} />
                  </article>
                ))}
              </div>
              <h2>{t('Quiz.improve')}</h2>
              <ul>
                {topics
                  .filter(
                    (topic: any) => topic.answered >= 3 && topic.incorrect >= 2,
                  )
                  .map((topic: any) => (
                    <li key={topic.id}>
                      {topic.lessonPath ? (
                        <Link href={topic.lessonPath}>{topic.title} →</Link>
                      ) : (
                        topic.title
                      )}
                    </li>
                  ))}
              </ul>
              <p className="test-footnote">{t('Quiz.evidenceNote')}</p>
              <h2>{t('Quiz.history')}</h2>
              <div className="test-history">
                {[...history].reverse().map((a: any) => (
                  <Link href={`/tests/results/${a.id}`} key={a.id}>
                    <time>{new Date(a.finishedAt).toLocaleString(locale)}</time>
                    <span>{a.languageSlug}</span>
                    <strong>{a.score}/10</strong>
                    <span>{clock(a.timeUsed)} →</span>
                  </Link>
                ))}
              </div>
            </>
          );
        })()}
    </div>
  );
}
