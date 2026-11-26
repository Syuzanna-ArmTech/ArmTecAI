'use client';
import { useTranslations } from './LocaleProvider';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '../lib/api';
import { accountDashboard, useSession } from './SessionProvider';

export function AuthForm({ mode }: { mode: string }) {
  const { t, text, locale } = useTranslations();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [visible, setVisible] = useState(false);
  const [confirmedVisible, setConfirmedVisible] = useState(false);
  const [token, setToken] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const router = useRouter();
  const { refresh } = useSession();
  const register = mode === 'register',
    forgot = mode === 'forgot-password',
    reset = mode === 'reset-password';
  useEffect(() => {
    if (!reset) return;
    const value =
      new URLSearchParams(location.hash.slice(1)).get('token') ?? '';
    setToken(value);
    if (!/^[A-Za-z0-9_-]{43}$/.test(value))
      setError('auth.error.RESET_TOKEN_INVALID');
    if (location.hash)
      history.replaceState(
        history.state,
        '',
        location.pathname + location.search,
      );
  }, [reset]);
  const validate = (form: HTMLFormElement) => {
    const data = new FormData(form);
    const errors: Record<string, string> = {};
    for (const name of register
      ? ['firstName', 'lastName', 'email', 'password', 'confirmPassword']
      : forgot
        ? ['email']
        : reset
          ? ['password', 'confirmPassword']
          : ['email', 'password']) {
      const value = String(data.get(name) ?? '');
      if (!value.trim()) errors[name] = 'auth.required';
      else if (
        name === 'email' &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
      )
        errors[name] = 'auth.invalidEmail';
      else if (
        name.toLowerCase().includes('password') &&
        (value.length < 12 || value.length > 128)
      )
        errors[name] = 'auth.passwordLength';
    }
    if (
      (register || reset) &&
      data.get('password') !== data.get('confirmPassword')
    )
      errors.confirmPassword = 'auth.mismatch';
    if (register && data.get('consent') !== 'on')
      errors.consent = 'auth.termsRequired';
    return errors;
  };
  const help = (name: string) =>
    touched[name] && fields[name] ? (
      <small className="field-error" id={`auth-${name}-error`}>
        {t(fields[name])}
      </small>
    ) : null;
  const described = (name: string) =>
    touched[name] && fields[name] ? `auth-${name}-error` : undefined;
  const title = reset
    ? t('auth.resetTitle')
    : register
      ? t('AuthForm.005')
      : forgot
        ? t('AuthForm.006')
        : t('AuthForm.007');
  return (
    <div className="auth-layout">
      <div className="auth-story">
        <div className="eyebrow">ARMTEC AI LEARNING</div>
        <h1>
          {t('AuthForm.001')}
          <br />
          <em>{t('AuthForm.002')}</em>
        </h1>
        <p>{t('AuthForm.003')}</p>
        <div className="auth-code-preview" aria-hidden="true">
          <span>JavaScript</span>
          <pre>
            <code>
              {
                'const learner = {\n  curiosity: true,\n  progress: "infinite"\n};\n\nlearn().practice().create();'
              }
            </code>
          </pre>
          <i />
          <i />
          <i />
        </div>
        <p className="auth-security-note">{t('auth.secure')}</p>
        <Link href="/">{t('AuthForm.004')}</Link>
      </div>
      <section className="auth-card card" aria-labelledby="auth-title">
        <h2 id="auth-title">{title}</h2>
        <p>
          {reset
            ? t('auth.resetIntro')
            : register
              ? t('auth.registerIntro')
              : forgot
                ? t('AuthForm.009')
                : t('auth.loginIntro')}
        </p>
        {success ? (
          <div className="auth-success" role="status">
            <p>{text(success)}</p>
            <Link className="button" href="/login">
              {t('auth.login')}
            </Link>
          </div>
        ) : (
          <form
            method="post"
            action={'/api/auth/' + mode}
            onInput={(e) => {
              setFields(validate(e.currentTarget));
              const field = e.target;
              if (field instanceof HTMLInputElement && field.name)
                setTouched((old) => ({ ...old, [field.name]: true }));
            }}
            onBlur={(e) => {
              const target = e.target;
              if (target instanceof HTMLInputElement && target.name) {
                setTouched((old) => ({ ...old, [target.name]: true }));
                setFields(validate(e.currentTarget));
              }
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (submitting.current) return;
              const form = e.currentTarget;
              const errors = validate(form);
              setFields(errors);
              setTouched(
                Object.fromEntries(
                  Object.keys(errors).map((key) => [key, true]),
                ),
              );
              if (Object.keys(errors).length) {
                (
                  form.elements.namedItem(
                    Object.keys(errors)[0],
                  ) as HTMLInputElement
                )?.focus();
                return;
              }
              submitting.current = true;
              setBusy(true);
              setError('');
              const data = Object.fromEntries(new FormData(form));
              try {
                const result = await api(
                  `/auth/${mode === 'register' || forgot || reset ? mode : 'login'}`,
                  {
                    method: 'POST',
                    body: JSON.stringify(
                      forgot
                        ? { email: data.email, preferredLanguage: locale }
                        : reset
                          ? {
                              token,
                              password: data.password,
                              confirmPassword: data.confirmPassword,
                            }
                          : register
                            ? {
                                firstName: data.firstName,
                                lastName: data.lastName,
                                email: data.email,
                                password: data.password,
                                confirmPassword: data.confirmPassword,
                                consent: data.consent === 'on',
                                preferredLanguage: locale,
                              }
                            : {
                                email: data.email,
                                password: data.password,
                                remember: data.remember === 'on',
                              },
                    ),
                  },
                );
                if (forgot || reset) {
                  setSuccess(
                    t(forgot ? 'auth.recoveryRequested' : 'auth.resetSuccess'),
                  );
                  setToken('');
                } else {
                  await refresh();
                  window.dispatchEvent(new Event('armtec-auth-change'));
                  router.push(
                    accountDashboard(result.role) +
                      (register ? '?welcome=1' : ''),
                  );
                  router.refresh();
                }
              } catch (err) {
                setError((err as Error).message);
              } finally {
                submitting.current = false;
                setBusy(false);
              }
            }}
          >
            <fieldset className="auth-fields" disabled={!hydrated || busy}>
              {register && (
                <div className="form-row">
                  {(['firstName', 'lastName'] as const).map((name, i) => (
                    <label key={name}>
                      {t(i ? 'AuthForm.012' : 'AuthForm.011')}
                      <input
                        name={name}
                        autoComplete={i ? 'family-name' : 'given-name'}
                        required
                        maxLength={80}
                        aria-invalid={!!described(name)}
                        aria-describedby={described(name)}
                      />
                      {help(name)}
                    </label>
                  ))}
                </div>
              )}
              {!reset && (
                <label>
                  {t('AuthForm.013')}
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    maxLength={254}
                    aria-invalid={!!described('email')}
                    aria-describedby={described('email')}
                  />
                  {help('email')}
                </label>
              )}
              {!forgot && (
                <label>
                  {t(reset ? 'auth.newPassword' : 'AuthForm.014')}
                  <span className="password-control">
                    <input
                      type={visible ? 'text' : 'password'}
                      name="password"
                      autoComplete={
                        register || reset ? 'new-password' : 'current-password'
                      }
                      required
                      minLength={12}
                      maxLength={128}
                      aria-invalid={!!described('password')}
                      aria-describedby={
                        described('password') ??
                        (register || reset ? 'password-guidance' : undefined)
                      }
                    />
                    <button
                      type="button"
                      aria-pressed={visible}
                      aria-label={`${t(visible ? 'auth.hide' : 'auth.show')} ${t('AuthForm.014')}`}
                      onClick={() => setVisible(!visible)}
                    >
                      {t(visible ? 'auth.hide' : 'auth.show')}
                    </button>
                  </span>
                  {help('password')}
                  {(register || reset) && (
                    <small id="password-guidance">
                      {t('auth.passwordRule')}
                    </small>
                  )}
                </label>
              )}
              {(register || reset) && (
                <label>
                  {t('AuthForm.016')}
                  <span className="password-control">
                    <input
                      name="confirmPassword"
                      type={confirmedVisible ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                      aria-invalid={!!described('confirmPassword')}
                      aria-describedby={described('confirmPassword')}
                    />
                    <button
                      type="button"
                      aria-pressed={confirmedVisible}
                      aria-label={`${t(confirmedVisible ? 'auth.hide' : 'auth.show')} ${t('AuthForm.016')}`}
                      onClick={() => setConfirmedVisible(!confirmedVisible)}
                    >
                      {t(confirmedVisible ? 'auth.hide' : 'auth.show')}
                    </button>
                  </span>
                  {help('confirmPassword')}
                </label>
              )}
              {register && (
                <div>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      name="consent"
                      required
                      aria-describedby={described('consent')}
                    />
                    <span>
                      {t('AuthForm.017')}{' '}
                      <Link href="/privacy">{t('AuthForm.018')}</Link>{' '}
                      {t('AuthForm.019')}{' '}
                      <Link href="/terms">{t('AuthForm.020')}</Link>
                      {t('AuthForm.021')}
                    </span>
                  </label>
                  {help('consent')}
                </div>
              )}
              {!register && !forgot && !reset && (
                <label className="checkbox">
                  <input type="checkbox" name="remember" />
                  <span>{t('auth.remember')}</span>
                </label>
              )}
              {error && (
                <p className="error" role="alert">
                  {error.startsWith('auth.') ? t(error) : text(error)}
                </p>
              )}
              <button
                className="button auth-submit"
                disabled={busy || (reset && !token)}
                aria-busy={busy}
              >
                {t(
                  busy
                    ? 'AuthForm.022'
                    : reset
                      ? 'auth.resetSubmit'
                      : register
                        ? 'auth.register'
                        : forgot
                          ? 'AuthForm.024'
                          : 'auth.login',
                )}
              </button>
            </fieldset>
          </form>
        )}
        <div className="auth-links">
          <Link href={register ? '/login' : '/register'}>
            {t(register ? 'AuthForm.026' : 'AuthForm.027')}
          </Link>
          {!forgot && <Link href="/forgot-password">{t('AuthForm.028')}</Link>}
        </div>
      </section>
    </div>
  );
}
