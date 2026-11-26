'use client';
import { useTranslations } from '../LocaleProvider';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../SessionProvider';
import { api } from '../../lib/api';
import {
  checkLessonAnswer,
  type LessonQuestion,
} from '../../lib/learning-content';

export function LessonQuestions({
  questions,
  lessonId,
}: {
  questions: LessonQuestion[];
  lessonId: string;
}) {
  const { t, text } = useTranslations();
  const { user, status } = useSession();
  const [saveError, setSaveError] = useState('');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({}),
    [checked, setChecked] = useState<Record<string, boolean>>({});
  const identity = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    if (identity.current !== (user?.id ?? null)) {
      setAnswers({});
      setChecked({});
      identity.current = user?.id ?? null;
    }
    setReady(false);
    if (status === 'loading') return;
    if (!user) {
      setReady(true);
      if (status === 'unavailable')
        setSaveError('auth.error.SERVICE_UNAVAILABLE');
      return;
    }
    api('/learning/progress')
      .then((rows) => {
        const quiz = rows.find(
          (row: { lessonId: string }) => row.lessonId === lessonId,
        )?.answers;
        if (!active) return;
        if (quiz?.answers) setAnswers(quiz.answers);
        if (Array.isArray(quiz?.checked))
          setChecked(
            Object.fromEntries(quiz.checked.map((id: string) => [id, true])),
          );
        setReady(true);
      })
      .catch(() => {
        if (active) setSaveError('auth.progressSaveError');
      });
    return () => {
      active = false;
    };
  }, [user?.id, lessonId, status]);
  function answer(id: string, value: string) {
    setAnswers((current) => ({ ...current, [id]: value }));
    setChecked((current) => ({ ...current, [id]: false }));
  }
  const correct = questions.filter(
    (q) => checked[q.id] && checkLessonAnswer(q, answers[q.id] ?? ''),
  ).length;
  return (
    <section id="questions" className="lesson-section">
      <div className="lesson-section-kicker">{t('LessonQuestions.001')}</div>
      <h2>{t('LessonQuestions.002')}</h2>
      <p>{t('LessonQuestions.003')}</p>
      <div className="question-list">
        {questions.map((question, index) => {
          const isChecked = checked[question.id],
            isCorrect =
              isChecked &&
              checkLessonAnswer(question, answers[question.id] ?? '');
          return (
            <fieldset
              key={question.id}
              className="lesson-question"
              disabled={!ready}
            >
              <legend>
                <span className="question-number">{text(index + 1)}</span>
                {text(question.question)}
              </legend>
              {question.type === 'choice' ? (
                <div className="question-options">
                  {question.options?.map((option) => (
                    <label
                      key={option}
                      className={
                        answers[question.id] === option ? 'selected' : ''
                      }
                    >
                      <input
                        type="radio"
                        name={question.id}
                        value={option}
                        checked={answers[question.id] === option}
                        onChange={() => answer(question.id, option)}
                      />
                      <span>{text(option)}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <label className="question-short">
                  {t('LessonQuestions.004')}
                  <input
                    name={question.id}
                    value={answers[question.id] ?? ''}
                    onChange={(event) =>
                      answer(question.id, event.target.value)
                    }
                    maxLength={400}
                    autoComplete="off"
                  />
                </label>
              )}
              <button
                className="button secondary question-check"
                disabled={!ready || saving || !answers[question.id]?.trim()}
                onClick={async () => {
                  const next = { ...checked, [question.id]: true };
                  setChecked(next);
                  setSaveError('');
                  if (!user) return;
                  setSaving(true);
                  try {
                    await api('/learning/progress/' + lessonId, {
                      method: 'PUT',
                      body: JSON.stringify({
                        answers,
                        checked: Object.keys(next).filter((id) => next[id]),
                      }),
                    });
                  } catch {
                    setSaveError('auth.progressSaveError');
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {t('LessonQuestions.005')}
              </button>
              {isChecked && (
                <div
                  className="question-feedback"
                  data-correct={isCorrect}
                  role="status"
                >
                  <strong>
                    {text(
                      isCorrect
                        ? t('LessonQuestions.006')
                        : t('LessonQuestions.007'),
                    )}
                  </strong>
                  <p>{text(question.explanation)}</p>
                </div>
              )}
            </fieldset>
          );
        })}
      </div>
      <p className="quiz-summary" role="status">
        {t('LessonQuestions.008')}
        {correct} / {questions.length}
      </p>
      {saveError && (
        <p className="error" role="alert">
          {t(saveError)}
        </p>
      )}
    </section>
  );
}
