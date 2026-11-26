'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from './SessionProvider';
import { useTranslations } from './LocaleProvider';
export function EnrollButton({ courseId }: { courseId: string }) {
  const { user } = useSession();
  const { t, text } = useTranslations();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  return (
    <div className="course-enrollment">
      {user ? (
        <button
          className="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMessage('');
            try {
              await api('/courses/' + courseId + '/enroll', {
                method: 'POST',
                body: '{}',
              });
              setMessage(t('DataView.017'));
            } catch (error) {
              setMessage((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('DataView.018')}
        </button>
      ) : (
        <Link className="button secondary" href="/login">
          {t('auth.login')}
        </Link>
      )}
      {message && <p role="status">{text(message)}</p>}
    </div>
  );
}
