'use client';
import { useTranslations } from '../LocaleProvider';

import { useCallback, useEffect, useId, useRef, useState } from 'react';

class ChatRequestError extends Error {
  constructor(
    message: string,
    public retryable = false,
    public configurationFailure = false,
  ) {
    super(message);
  }
}
const transientCodes = [
  'AI_TIMEOUT',
  'AI_NETWORK_ERROR',
  'AI_PROVIDER_UNAVAILABLE',
  'AI_PROVIDER_RATE_LIMITED',
  'AI_RATE_LIMITED',
  'AUTH_UNAVAILABLE',
];
const configurationCodes = [
  'AI_KEY_MISSING',
  'AI_MODEL_MISSING',
  'AI_DISABLED',
  'AI_SDK_MISSING',
  'AI_KEY_INVALID',
  'AI_MODEL_INVALID',
  'AI_BILLING_ERROR',
  'AI_QUOTA_EXCEEDED',
  'AI_ACCESS_DENIED',
  'AI_PROVIDER_LIMIT_UNKNOWN',
  'AI_NETWORK_BLOCKED',
  'AI_TLS_ERROR',
];
type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  notice?: string;
};
type Pending = { action: string; text: string };
const actions = [
  ['simplify', 'LessonAssistant.001'],
  ['example', 'LessonAssistant.002'],
  ['check', 'LessonAssistant.003'],
  ['hint', 'LessonAssistant.004'],
] as const;
export function LessonAssistant({
  lessonId,
  title,
  courseTitle,
}: {
  lessonId: string;
  title: string;
  courseTitle?: string;
}) {
  const { t, text, locale } = useTranslations();
  const [question, setQuestion] = useState(''),
    [messages, setMessages] = useState<Message[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [consent, setConsent] = useState(false),
    [setup, setSetup] = useState(''),
    [status, setStatus] = useState<'loading' | 'ready' | 'blocked' | 'unknown'>(
      'loading',
    ),
    [hintCount, setHintCount] = useState(0),
    [retry, setRetry] = useState<Pending | null>(null),
    [retryAt, setRetryAt] = useState(0);
  const formId = useId();
  const trimmedQuestion = question.trim();
  const questionValid =
    trimmedQuestion.length >= 1 && trimmedQuestion.length <= 1500;
  const coolingDown = retryAt > Date.now();
  const canSubmit = questionValid && consent && !busy && !coolingDown;
  const validationMessage = busy
    ? t('LessonAssistant.005')
    : !trimmedQuestion
      ? t('LessonAssistant.006')
      : trimmedQuestion.length > 1500
        ? t('LessonAssistant.007')
        : !consent
          ? t('LessonAssistant.008')
          : t('LessonAssistant.009');
  const controller = useRef<AbortController | null>(null),
    inFlight = useRef(false),
    requestTimeout = useRef(30000),
    retryCount = useRef(0),
    bottom = useRef<HTMLDivElement>(null);
  const loadStatus = useCallback(async (signal?: AbortSignal) => {
    setStatus('loading');
    try {
      const response = await fetch('/api/ai/chat', {
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(6000)])
          : AbortSignal.timeout(6000),
        cache: 'no-store',
      });
      const result = await response.json();
      if (
        !response.ok ||
        !result.ok ||
        typeof result.data?.available !== 'boolean'
      )
        throw new Error('Invalid readiness response');
      if (signal?.aborted) return;
      setSetup(result.data.configurationError ?? '');
      setStatus(result.data.available ? 'ready' : 'blocked');
      const timeout = result.data.requestTimeoutMs;
      if (Number.isInteger(timeout) && timeout >= 11000 && timeout <= 70000)
        requestTimeout.current = timeout;
    } catch {
      if (signal?.aborted) return;
      setSetup(t('LessonAssistant.010'));
      setStatus('unknown');
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void loadStatus(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadStatus]);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!retryAt) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const remaining = retryAt - Date.now();
      if (remaining <= 0) setRetryAt(0);
      else timer = setTimeout(check, Math.min(2147483647, remaining));
    };
    check();
    return () => clearTimeout(timer);
  }, [retryAt]);
  useEffect(() => {
    if (!messages.length && !busy) return;
    const chat = bottom.current?.parentElement;
    chat?.scrollTo({
      top: chat.scrollHeight,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }, [messages, busy]);
  async function send(action: string, retryText?: string, isRetry = false) {
    if (inFlight.current || retryAt > Date.now()) return;
    if (isRetry && retryCount.current >= 2) return;
    if (action === 'hint' && hintCount >= 3) return;
    const text = (retryText ?? question).trim();
    setError('');
    if (['ask', 'check'].includes(action) && !text) {
      setError(t('LessonAssistant.011'));
      return;
    }
    if (text.length > 1500) {
      setError(t('LessonAssistant.007'));
      return;
    }
    if (!consent) {
      setError(t('LessonAssistant.012'));
      return;
    }
    inFlight.current = true;
    retryCount.current = isRetry ? retryCount.current + 1 : 0;
    setBusy(true);
    setRetry(null);
    const userText =
      (action === 'hint'
        ? t('LessonAssistant.013', { p0: hintCount + 1 })
        : text) ||
      t(actions.find(([key]) => key === action)?.[1] ?? 'LessonAssistant.014');
    // Only completed exchanges form history. Failed attempts stay retryable without duplication.
    const history = messages
      .slice(-8)
      .map(({ role, text }) => ({ role, text }));
    while (history.reduce((sum, item) => sum + item.text.length, 0) > 16000)
      history.splice(0, 2);
    controller.current = new AbortController();
    const timeout = setTimeout(
      () => controller.current?.abort(),
      requestTimeout.current,
    );
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.current.signal,
        body: JSON.stringify({
          locale,
          lessonId,
          action,
          message: text,
          consent,
          history,
          hintLevel: action === 'hint' ? hintCount + 1 : 1,
        }),
      });
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error(t('LessonAssistant.015'));
      }
      if (!response.ok || !result.ok) {
        const seconds =
          result.error?.retryAfterSeconds ??
          Number(response.headers.get('Retry-After'));
        if (result.error?.retryable && Number.isFinite(seconds) && seconds > 0)
          setRetryAt(Date.now() + Math.min(seconds, 2147483647) * 1000);
        throw new ChatRequestError(
          (result.error?.message || t('LessonAssistant.016')) +
            (result.requestId ? ' · ' + result.requestId.slice(0, 8) : ''),
          result.error?.retryable ??
            transientCodes.includes(result.error?.code),
          configurationCodes.includes(result.error?.code),
        );
      }
      if (
        typeof result.data?.reply !== 'string' ||
        result.data.source !== 'openai'
      )
        throw new Error(t('LessonAssistant.017'));
      setSetup('');
      setStatus('ready');
      setMessages((current) => [
        ...current.slice(-6),
        { id: crypto.randomUUID(), role: 'user', text: userText },
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: result.data.reply,
          notice: result.data.notice,
        },
      ]);
      setQuestion('');
      if (action === 'hint') setHintCount((count) => count + 1);
    } catch (caught) {
      const transient =
        (caught as Error).name === 'AbortError' ||
        caught instanceof TypeError ||
        (caught instanceof ChatRequestError && caught.retryable);
      setRetry(transient && retryCount.current < 2 ? { action, text } : null);
      if (caught instanceof ChatRequestError && caught.configurationFailure) {
        setSetup(caught.message);
        setStatus('blocked');
      }
      setError(
        (caught as Error).name === 'AbortError'
          ? t('LessonAssistant.018')
          : caught instanceof TypeError
            ? t('LessonAssistant.019')
            : (caught as Error).message,
      );
    } finally {
      clearTimeout(timeout);
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      id="lesson-assistant"
      className="lesson-assistant"
      aria-busy={busy}
    >
      <div className="lesson-assistant-heading">
        <span className="ai-mark" aria-hidden>
          AI
        </span>
        <div>
          <h2>{t('textures.001')}</h2>
          <span>
            {courseTitle ? `${courseTitle} · OpenAI` : t('LessonAssistant.020')}
          </span>
        </div>
        <button
          className="assistant-clear"
          disabled={busy || !messages.length}
          onClick={() => {
            setMessages([]);
            setError('');
            setRetry(null);
            setHintCount(0);
            setQuestion('');
          }}
        >
          {t('LessonAssistant.021')}
        </button>
      </div>
      <p>
        {t('LessonAssistant.022')}
        {text(title)}
        {t('LessonAssistant.023')}
      </p>
      {setup && (
        <div className="assistant-source-note" role="status">
          <p>{text(setup)}</p>
          <button
            type="button"
            className="assistant-status-refresh"
            disabled={busy || status === 'loading'}
            onClick={() => void loadStatus()}
          >
            {text(
              status === 'loading'
                ? t('LessonAssistant.024')
                : t('LessonAssistant.025'),
            )}
          </button>
        </div>
      )}
      <div
        className="lesson-chat"
        role="log"
        aria-label={t('LessonAssistant.026')}
        aria-live="polite"
      >
        {!messages.length && (
          <p className="assistant-welcome">
            {t(courseTitle ? 'Academy.welcomeLesson' : 'LessonAssistant.027')}
          </p>
        )}
        {messages.map((message) => (
          <div
            key={message.id}
            className={'lesson-chat-message ' + message.role}
          >
            <strong>
              {text(
                message.role === 'user'
                  ? t('LessonAssistant.028')
                  : t('textures.001'),
              )}
            </strong>
            <p>{message.text}</p>
            {message.notice && <small>{text(message.notice)}</small>}
          </div>
        ))}
        {busy && (
          <div className="assistant-thinking" role="status">
            <span aria-hidden>● ● ●</span> {t('LessonAssistant.029')}
          </div>
        )}
        <div ref={bottom} />
      </div>
      <div className="assistant-actions">
        {actions.map(([action, label]) => (
          <button
            key={action}
            disabled={
              busy ||
              coolingDown ||
              !consent ||
              (action === 'hint' && hintCount >= 3)
            }
            onClick={() => void send(action)}
          >
            {text(
              action === 'hint'
                ? hintCount >= 3
                  ? t('LessonAssistant.030')
                  : `${t(label)} ${hintCount + 1}/3`
                : t(label),
            )}
          </button>
        ))}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send('ask');
        }}
      >
        <label>
          {t('LessonAssistant.031')}
          <textarea
            placeholder={t(
              courseTitle ? 'Academy.askLesson' : 'LessonAssistant.032',
            )}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={1500}
            aria-describedby={`${formId}-length ${formId}-counter`}
            aria-invalid={(question.length > 0 && !questionValid) || undefined}
            rows={3}
            disabled={busy}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send('ask');
              }
            }}
          />
        </label>
        <p id={`${formId}-length`} className="assistant-input-help">
          {t('LessonAssistant.033')}
        </p>
        <span id={`${formId}-counter`} className="assistant-counter">
          {question.length} {t('LessonAssistant.034')}
        </span>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={consent}
            disabled={busy}
            onChange={(event) => setConsent(event.target.checked)}
          />
          {t('LessonAssistant.035')}
        </label>
        <p className="fine">{t('LessonAssistant.036')}</p>
        {error && (
          <div className="assistant-error" role="alert">
            <p>{text(error)}</p>
            {retry && (
              <button
                type="button"
                className="button secondary"
                disabled={busy || coolingDown}
                onClick={() => void send(retry.action, retry.text, true)}
              >
                {t('LessonAssistant.037')}
              </button>
            )}
          </div>
        )}
        {coolingDown && (
          <p role="status" className="fine">
            {t('LessonAssistant.cooldown')}
          </p>
        )}
        <button
          className="button assistant-submit"
          type="submit"
          disabled={!canSubmit}
          aria-describedby={`${formId}-validation`}
        >
          {text(busy ? t('LessonAssistant.038') : t('LessonAssistant.039'))}
          {text(' ')}
          <span aria-hidden>↗</span>
        </button>
        <p
          id={`${formId}-validation`}
          className="assistant-validation"
          role="status"
        >
          {text(validationMessage)}
        </p>
      </form>
    </section>
  );
}
