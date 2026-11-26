'use client';
import { useTranslations } from './LocaleProvider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';
import { ContentLanguageNotice } from './LocaleProvider';
import { ProfileSettings } from './ProfileSettings';
import { localizeContent } from '../lib/content-localization';

export function DataView({
  area,
  segments,
}: {
  area: string;
  segments: string[];
}) {
  const { t, text, locale } = useTranslations();
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(''),
    [refresh, setRefresh] = useState(0),
    [message, setMessage] = useState('');
  const section = segments[0] || 'dashboard';
  const endpoint =
    section === 'profile'
      ? '/me'
      : area === 'learn'
        ? section === 'courses'
          ? segments[1]
            ? '/courses/' + segments[1] + '/topics'
            : '/courses'
          : section === 'skills'
            ? '/learners/me/skills'
            : section === 'history'
              ? '/learners/me/history'
              : section === 'assessments'
                ? '/assessments'
                : '/learners/me/next-task'
        : area === 'teacher'
          ? section === 'groups' && segments[1]
            ? '/teacher/groups/' + segments[1] + '/analytics'
            : section === 'tasks'
              ? '/teacher/tasks'
              : '/teacher/groups'
          : section === 'users'
            ? '/admin/users'
            : section === 'audit'
              ? '/admin/audit'
              : '/admin/system';
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setData(null);
    setError('');
    api(endpoint, { signal: controller.signal })
      .then((x) => {
        if (active) setData(x);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [endpoint, refresh]);
  if (error)
    return (
      <div className="error" role="alert">
        <p>{text(error)}</p>
        <button
          className="button secondary"
          onClick={() => setRefresh(refresh + 1)}
        >
          {t('error.003')}
        </button>
      </div>
    );
  if (data === null)
    return (
      <div className="loading" role="status">
        {t('DataView.001')}
      </div>
    );
  const empty = (
    <div className="empty">
      <h3>{t('DataView.002')}</h3>
      <p>{t('DataView.003')}</p>
    </div>
  );
  if (area === 'learn' && section === 'dashboard')
    return (
      <>
        <div className="eyebrow">{t('DataView.004')}</div>
        <h1>{t('DataView.005')}</h1>
        <div className="app-grid">
          <section className="card">
            <span className="pill">{t('DataView.006')}</span>
            <h2 style={{ marginTop: 20 }}>
              {text(data.task?.title ?? t('DataView.007'))}
            </h2>
            <p>{text(data.reason)}</p>
            {data.task ? (
              <Link
                className="button"
                href={'/learn/tasks/' + data.task.taskId}
              >
                {t('DataView.008')}
              </Link>
            ) : (
              <Link className="button" href="/learn/courses">
                {t('DataView.009')}
              </Link>
            )}
          </section>
          <section className="card">
            <h2>{t('AppShell.002')}</h2>
            <p>{t('DataView.010')}</p>
            <Link className="text-button" href="/learn/skills">
              {t('DataView.011')}
            </Link>
          </section>
          <section className="card wide">
            <h2>{t('DataView.012')}</h2>
            <p>{t('DataView.013')}</p>
            <Link className="text-button" href="/learn/history">
              {t('DataView.014')}
            </Link>
          </section>
        </div>
      </>
    );
  if (section === 'courses' && area === 'learn')
    return (
      <>
        {segments[1] && <ContentLanguageNotice />}
        <h1>{text(segments[1] ? t('DataView.015') : t('page.001'))}</h1>
        {message && (
          <p role="status" className="notice">
            {text(message)}
          </p>
        )}
        <div className="list">
          {data.length
            ? data.map((original: any) => {
                const { value: item, translated } = localizeContent(
                  segments[1] ? 'topic' : 'course',
                  original,
                  locale,
                );
                return segments[1] ? (
                  <section key={item.id} className="card">
                    <h2>{text(item.title)}</h2>
                    {item.tasks.length ? (
                      item.tasks.map((t: any) => (
                        <Link
                          className="list-item"
                          href={'/learn/tasks/' + t.id}
                          key={t.id}
                        >
                          {text(t.versions[0]?.title)}
                        </Link>
                      ))
                    ) : (
                      <p>{t('DataView.016')}</p>
                    )}
                  </section>
                ) : (
                  <section className="card" key={item.id}>
                    {!translated && <ContentLanguageNotice />}
                    <h2>{text(item.title)}</h2>
                    <p>{text(item.description)}</p>
                    <div className="hero-actions">
                      <button
                        className="button"
                        onClick={async () => {
                          try {
                            await api('/courses/' + item.id + '/enroll', {
                              method: 'POST',
                              body: '{}',
                            });
                            setMessage(t('DataView.017'));
                          } catch (e) {
                            setMessage((e as Error).message);
                          }
                        }}
                      >
                        {t('DataView.018')}
                      </button>
                      <Link
                        className="button secondary"
                        href={'/learn/courses/' + item.id}
                      >
                        {t('DataView.019')}
                      </Link>
                    </div>
                  </section>
                );
              })
            : empty}
        </div>
      </>
    );
  if (area === 'learn' && section === 'skills')
    return (
      <>
        <h1>{t('AppShell.002')}</h1>
        {data.length ? (
          <div className="app-grid">
            {data.map((s: any) => (
              <article className="card" key={s.skillId}>
                <h2>{text(s.skill.title)}</h2>
                <p>
                  {text(
                    s.score === null ? t('DataView.020') : s.score + ' / 100',
                  )}{' '}
                  ·{text(' ')}
                  {text(s.provisional ? t('DataView.021') : t('DataView.022'))}
                </p>
                <progress
                  value={s.score ?? 0}
                  max={100}
                  aria-label={text(s.skill.title)}
                />
                <p>
                  {t('DataView.023')}
                  {s.evidenceCount}
                </p>
              </article>
            ))}
          </div>
        ) : (
          empty
        )}
      </>
    );
  if (area === 'learn' && section === 'history')
    return (
      <>
        <h1>{t('AppShell.003')}</h1>
        {data.length ? (
          <div className="table-wrap card">
            <table>
              <thead>
                <tr>
                  <th>{t('DataView.024')}</th>
                  <th>{t('DataView.025')}</th>
                  <th>{t('DataView.026')}</th>
                  <th>{t('DataView.027')}</th>
                  <th>{t('DataView.028')}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((s: any) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={'/learn/tasks/' + s.taskVersion.taskId}>
                        {text(s.taskVersion.title)}
                      </Link>
                    </td>
                    <td>{s.taskVersion.version}</td>
                    <td>
                      {text(
                        s.mode === 'run'
                          ? t('DataView.029')
                          : t('DataView.030'),
                      )}
                    </td>
                    <td>{t('status.' + s.status)}</td>
                    <td>{text(s.score ?? '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          empty
        )}
      </>
    );
  if (section === 'profile') return <ProfileSettings initialUser={data} />;
  if (area === 'learn' && section === 'assessments')
    return (
      <>
        <ContentLanguageNotice />
        <h1>{t('AppShell.004')}</h1>
        {data.length
          ? data.map((a: any) => (
              <article key={a.id} className="card">
                <h2>{text(a.title)}</h2>
                <p>
                  {text(
                    a.kind === 'PRE' ? t('DataView.035') : t('DataView.036'),
                  )}
                  {text(' ')}· {a.durationMinutes} {t('DataView.037')}
                </p>
                <p className="notice">{t('DataView.038')}</p>
              </article>
            ))
          : empty}
      </>
    );
  if (
    area === 'teacher' &&
    ['dashboard', 'groups', 'analytics', 'reports'].includes(section)
  )
    return (
      <>
        <h1>
          {text(
            section === 'reports'
              ? t('AppShell.010')
              : section === 'analytics'
                ? t('AppShell.009')
                : t('AppShell.007'),
          )}
        </h1>
        {message && (
          <p className="notice" role="status">
            {text(message)}
          </p>
        )}
        {segments[1] ? (
          <section className="card">
            <h2>{t('DataView.039')}</h2>
            <p>
              {t('DataView.040')}
              {data.learnerCount}
            </p>
            <p>
              {t('DataView.041')}
              {data.rows.length}
            </p>
            <p className="fine">{t('DataView.042')}</p>
          </section>
        ) : data.length ? (
          <div className="list">
            {data.map((g: any) => (
              <div className="card" key={g.id}>
                <h2>{text(g.title)}</h2>
                <p>
                  {t('DataView.043')}
                  {text(g._count.enrollments)}
                </p>
                <Link className="text-button" href={'/teacher/groups/' + g.id}>
                  {t('DataView.044')}
                </Link>
                {section === 'reports' && (
                  <a
                    className="button secondary"
                    href={'/api/teacher/reports/export?groupId=' + g.id}
                  >
                    {t('DataView.045')}
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          empty
        )}
      </>
    );
  if (area === 'teacher' && section === 'tasks')
    return (
      <>
        <h1>{t('AppShell.008')}</h1>
        <Link className="button" href="/teacher/tasks/new">
          {t('DataView.046')}
        </Link>
        <p className="notice">{t('DataView.047')}</p>
        {data.length ? (
          <div className="list">
            {data.map((t: any) => (
              <Link
                href={'/teacher/tasks/' + t.id + '/edit'}
                className="list-item"
                key={t.id}
              >
                <strong>{text(t.versions[0]?.title)}</strong>
                <span className="badge">
                  {text(
                    t.status === 'DRAFT'
                      ? t('DataView.048')
                      : t.status === 'PUBLISHED'
                        ? t('DataView.049')
                        : t('DataView.050'),
                  )}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          empty
        )}
      </>
    );
  if (area === 'admin' && section === 'users')
    return (
      <>
        <h1>{t('AppShell.011')}</h1>
        <div className="table-wrap card">
          <table>
            <thead>
              <tr>
                <th>{t('AuthForm.011')}</th>
                <th>{t('AuthForm.013')}</th>
                <th>{t('DataView.051')}</th>
                <th>{t('DataView.052')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((u: any) => (
                <tr key={u.id}>
                  <td>
                    {u.firstName} {u.lastName}
                  </td>
                  <td>{u.email}</td>
                  <td>{t('roles.' + u.role)}</td>
                  <td>
                    {text(u.blocked ? t('DataView.053') : t('DataView.054'))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  if (area === 'admin' && section === 'audit')
    return (
      <>
        <h1>{t('DataView.055')}</h1>
        {data.length ? (
          <div className="table-wrap card">
            <table>
              <thead>
                <tr>
                  <th>{t('DataView.056')}</th>
                  <th>{t('DataView.057')}</th>
                  <th>{t('DataView.058')}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((a: any) => (
                  <tr key={a.id}>
                    <td>
                      {text(
                        a.action === 'EXPORT' ? t('DataView.059') : a.action,
                      )}
                    </td>
                    <td>{text(a.target)}</td>
                    <td>
                      {text(new Date(a.createdAt).toLocaleString(locale))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          empty
        )}
      </>
    );
  if (area === 'admin')
    return (
      <>
        <h1>{t('DataView.060')}</h1>
        <div className="app-grid">
          <section className="card">
            <h2>{t('DataView.061')}</h2>
            <p>{t('DataView.062')}</p>
          </section>
          <section className="card">
            <h2>{t('DataView.063')}</h2>
            <p>{t('DataView.064')}</p>
          </section>
          <section className="card">
            <h2>{t('CinematicHero.008')}</h2>
            <p>{t('DataView.065')}</p>
          </section>
          <section className="card">
            <h2>{t('DataView.066')}</h2>
            <p>{t('DataView.067')}</p>
          </section>
        </div>
      </>
    );
  return <div className="notice">{t('DataView.068')}</div>;
}
