'use client';
import { useTranslations } from '../LocaleProvider';
import { useEffect, useState } from 'react';
import { useSession } from '../SessionProvider';
import { api } from '../../lib/api';
import {
  sampleLessons,
  validCompletedLessons,
} from '../../lib/learning-content';

const key = 'armtec:sample-course:v1',
  eventName = 'armtec-demo-progress';
function useCourseProgress() {
  const { user, status } = useSession();
  const [completed, setCompleted] = useState<string[]>([]);
  const [storage, setStorage] = useState<
    'loading' | 'local' | 'memory' | 'server' | 'unavailable'
  >('loading');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    setCompleted([]);
    setStorage('loading');
    setError('');
    const read = async () => {
      if (status === 'loading') return;
      if (status === 'unavailable') {
        if (active) setStorage('unavailable');
        return;
      }
      if (user) {
        try {
          const rows = await api('/learning/progress');
          if (active) {
            setCompleted(
              validCompletedLessons(
                rows
                  .filter((row: { completed: boolean }) => row.completed)
                  .map((row: { lessonId: string }) => row.lessonId),
              ),
            );
            setStorage('server');
            setError('');
          }
        } catch {
          if (active) {
            setStorage('unavailable');
            setError('auth.progressSaveError');
          }
        }
      } else {
        try {
          if (active) {
            setCompleted(
              validCompletedLessons(
                JSON.parse(localStorage.getItem(key) ?? '[]'),
              ),
            );
            setStorage('local');
          }
        } catch {
          if (active) setStorage('memory');
        }
      }
    };
    const external = (event: StorageEvent) => {
      if (event.key === key || event.key === null) void read();
    };
    const changed = () => {
      void read();
    };
    void read();
    window.addEventListener('storage', external);
    window.addEventListener(eventName, changed);
    return () => {
      active = false;
      window.removeEventListener('storage', external);
      window.removeEventListener(eventName, changed);
    };
  }, [user?.id, status]);
  async function toggle(lessonId: string) {
    if (saving || storage === 'loading' || storage === 'unavailable') return;
    setSaving(true);
    setError('');
    try {
      let current = completed;
      if (!user) {
        try {
          current = validCompletedLessons(
            JSON.parse(localStorage.getItem(key) ?? '[]'),
          );
        } catch {
          /* Memory mode. */
        }
      }
      const next = current.includes(lessonId)
        ? current.filter((id) => id !== lessonId)
        : validCompletedLessons([...current, lessonId]);
      if (user)
        await api('/learning/progress/' + lessonId, {
          method: 'PUT',
          body: JSON.stringify({ completed: next.includes(lessonId) }),
        });
      else {
        try {
          localStorage.setItem(key, JSON.stringify(next));
          setStorage('local');
        } catch {
          setStorage('memory');
        }
      }
      setCompleted(next);
      window.dispatchEvent(new Event(eventName));
    } catch {
      setError('auth.progressSaveError');
    } finally {
      setSaving(false);
    }
  }
  return { completed, storage, toggle, error, saving };
}
export function ProgressStorageNote() {
  const { user } = useSession();
  const { t } = useTranslations();
  return (
    <p className="learning-local-note">
      {t(user ? 'auth.serverProgress' : 'auth.guestProgress')}{' '}
      {t('CourseProgress.005')}
    </p>
  );
}
export function CourseProgress() {
  const { t, text } = useTranslations();
  const { completed, storage, error } = useCourseProgress();
  return (
    <div className="course-progress">
      <div>
        <strong>
          {completed.length} / {sampleLessons.length} {t('CourseCatalog.010')}
        </strong>
        <span>
          {text(
            storage === 'loading'
              ? t('CourseProgress.001')
              : storage === 'server'
                ? t('auth.serverProgress')
                : storage === 'unavailable'
                  ? t('auth.error.SERVICE_UNAVAILABLE')
                  : storage === 'local'
                    ? t('CourseProgress.002')
                    : t('CourseProgress.003'),
          )}
        </span>
      </div>
      <progress
        value={completed.length}
        max={sampleLessons.length}
        aria-label={t('CourseProgress.004')}
      />
      <small>{t('CourseProgress.005')}</small>
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}
export function CompleteLessonButton({ lessonId }: { lessonId: string }) {
  const { t, text } = useTranslations();
  const { completed, storage, toggle, error, saving } = useCourseProgress();
  const done = completed.includes(lessonId);
  return (
    <div className="lesson-complete">
      <button
        className={done ? 'button secondary' : 'button'}
        disabled={saving || storage === 'loading' || storage === 'unavailable'}
        onClick={() => toggle(lessonId)}
      >
        {text(done ? t('CourseProgress.006') : t('CourseProgress.007'))}
        {text(' ')}
        <span aria-hidden="true">{text(done ? '✓' : '→')}</span>
      </button>
      <span role="status">
        {text(done ? t('CourseProgress.008') : t('CourseProgress.009'))}
      </span>
      {storage === 'memory' && <p>{t('CourseProgress.010')}</p>}
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}
