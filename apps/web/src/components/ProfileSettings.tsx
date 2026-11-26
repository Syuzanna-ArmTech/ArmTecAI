'use client';
import { useState } from 'react';
import { api } from '../lib/api';
import { useTranslations } from './LocaleProvider';
import { useSession, type Account } from './SessionProvider';
import { resolveLocale } from '../lib/locale';

export function ProfileSettings({ initialUser }: { initialUser: Account }) {
  const { t, text, setLocale } = useTranslations();
  const { refresh } = useSession();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  async function logout(all: boolean) {
    setBusy(true);
    setError('');
    try {
      await api(all ? '/auth/logout-all' : '/auth/logout', {
        method: 'POST',
        body: '{}',
      });
      await refresh();
      location.assign('/login');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <section className="account-settings">
      <h1>{t('auth.profile')}</h1>
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          setMessage('');
          const data = Object.fromEntries(new FormData(e.currentTarget));
          try {
            await api('/me', { method: 'PATCH', body: JSON.stringify(data) });
            await refresh();
            setMessage(t('auth.saved'));
            setLocale(resolveLocale(data.preferredLanguage));
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>{t('auth.account')}</h2>
        <div className="form-row">
          <label>
            {t('AuthForm.011')}
            <input
              name="firstName"
              autoComplete="given-name"
              defaultValue={initialUser.firstName}
              required
              maxLength={80}
            />
          </label>
          <label>
            {t('AuthForm.012')}
            <input
              name="lastName"
              autoComplete="family-name"
              defaultValue={initialUser.lastName}
              required
              maxLength={80}
            />
          </label>
        </div>
        <p>
          {t('AuthForm.013')}: {initialUser.email}
        </p>
        <label>
          {t('auth.language')}
          <select
            name="preferredLanguage"
            defaultValue={resolveLocale(initialUser.preferredLanguage)}
          >
            <option value="hy">Հայերեն — HY</option>
            <option value="en">English — EN</option>
            <option value="ru">Русский — RU</option>
          </select>
        </label>
        <button className="button" disabled={busy}>
          {t('auth.save')}
        </button>
      </form>
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          setMessage('');
          const form = e.currentTarget,
            data = Object.fromEntries(new FormData(form));
          if (data.password !== data.confirmPassword) {
            setError(t('auth.mismatch'));
            return;
          }
          setBusy(true);
          try {
            await api('/auth/change-password', {
              method: 'POST',
              body: JSON.stringify(data),
            });
            form.reset();
            await refresh();
            setMessage(t('auth.changedPassword'));
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>{t('auth.changePassword')}</h2>
        {(['currentPassword', 'password', 'confirmPassword'] as const).map(
          (name, i) => (
            <label key={name}>
              {t(
                i === 0
                  ? 'auth.currentPassword'
                  : i === 1
                    ? 'auth.newPassword'
                    : 'AuthForm.016',
              )}
              <input
                name={name}
                type={visible ? 'text' : 'password'}
                autoComplete={i === 0 ? 'current-password' : 'new-password'}
                required
                minLength={12}
                maxLength={128}
              />
            </label>
          ),
        )}
        <button
          className="text-button"
          type="button"
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {t(visible ? 'auth.hide' : 'auth.show')}
        </button>
        <small>{t('auth.passwordRule')}</small>
        <button className="button" disabled={busy}>
          {t('auth.changePassword')}
        </button>
      </form>
      {message && (
        <p className="auth-success" role="status">
          {text(message)}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {text(error)}
        </p>
      )}
      <div className="profile-actions">
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => logout(false)}
        >
          {t('auth.logout')}
        </button>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => logout(true)}
        >
          {t('auth.logoutAll')}
        </button>
      </div>
    </section>
  );
}
