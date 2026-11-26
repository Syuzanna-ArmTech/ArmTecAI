'use client';
import { useTranslations } from './LocaleProvider';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '../lib/api';
import { LanguageSwitcher } from './LocaleProvider';
import { AccountWelcome } from './AccountWelcome';
const links = {
  learn: [
    ['dashboard', 'Իմ առաջընթացը'],
    ['courses', 'Դասընթացներ'],
    ['skills', 'Հմտությունների քարտեզ'],
    ['history', 'Լուծումների պատմություն'],
    ['assessments', 'Գնահատումներ'],
    ['profile', 'Իմ տվյալները'],
  ],
  teacher: [
    ['dashboard', 'Ամփոփում'],
    ['groups', 'Իմ խմբերը'],
    ['tasks', 'Առաջադրանքներ'],
    ['assessments', 'Գնահատումներ'],
    ['analytics', 'Վերլուծություն'],
    ['reports', 'Հաշվետվություններ'],
    ['profile', 'Իմ հաշիվը'],
  ],
  admin: [
    ['dashboard', 'Ամփոփում'],
    ['users', 'Օգտատերեր'],
    ['groups', 'Խմբեր'],
    ['courses', 'Դասընթացներ'],
    ['topics', 'Թեմաներ'],
    ['skills', 'Հմտություններ'],
    ['tasks', 'Առաջադրանքներ'],
    ['assessments', 'Գնահատումներ'],
    ['ai-settings', 'AI կարգավորումներ'],
    ['runner', 'Ստուգման ծառայություն'],
    ['audit', 'Աուդիտ'],
    ['settings', 'Կարգավորումներ'],
    ['system', 'Համակարգ'],
    ['profile', 'Իմ հաշիվը'],
  ],
};
export function AppShell({
  area,
  user,
  children,
}: {
  area: keyof typeof links;
  user: any;
  children: React.ReactNode;
}) {
  const { t, text } = useTranslations();
  const path = usePathname(),
    router = useRouter();
  const nav = (
    <nav aria-label={t('AppShell.020')}>
      <Link href="/tests">{t('Quiz.nav')}</Link>
      {area === 'admin' && <Link href="/admin/tests">{t('Quiz.admin')}</Link>}
      {area !== 'learn' && (
        <Link href={'/' + area + '/academy'}>{t('Academy.staff')}</Link>
      )}
      {links[area].map(([slug, label]) => (
        <Link
          className={path === '/' + area + '/' + slug ? 'active' : ''}
          key={slug}
          href={'/' + area + '/' + slug}
        >
          {text(label)}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Link href="/" className="brand">
          ArmTec AI Learning
        </Link>
        {text(nav)}
        <small>
          {t('AppShell.021')}
          <br />
          {t('AppShell.022')}
        </small>
      </aside>
      <div className="app-main">
        <details className="app-mobile-nav">
          <summary>{t('AppShell.023')}</summary>
          {text(nav)}
        </details>
        <header className="app-topbar">
          <span>
            {user.firstName} {user.lastName}
          </span>
          <div className="hero-actions">
            <LanguageSwitcher />
            <Link className="text-button" href="/">
              {t('AppShell.024')}
            </Link>
            <button
              className="text-button"
              onClick={async () => {
                try {
                  await api('/auth/logout', { method: 'POST', body: '{}' });
                  router.push('/login');
                  router.refresh();
                } catch {
                  window.alert(t('AppShell.025'));
                }
              }}
            >
              {t('AppShell.026')}
            </button>
          </div>
        </header>
        <main className="app-content" id="main">
          <AccountWelcome firstName={user.firstName} />
          {text(children)}
        </main>
      </div>
    </div>
  );
}
