'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from './LocaleProvider';
export function AccountWelcome({ firstName }: { firstName: string }) {
  const { t } = useTranslations();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.get('welcome') === '1') {
      setShow(true);
      url.searchParams.delete('welcome');
      history.replaceState(
        history.state,
        '',
        url.pathname + url.search + url.hash,
      );
    }
  }, []);
  return show ? (
    <p className="auth-success" role="status">
      {t('auth.welcome', { name: firstName })}
    </p>
  ) : null;
}
