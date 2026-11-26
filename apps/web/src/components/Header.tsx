'use client';
import { useTranslations } from './LocaleProvider';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LanguageSwitcher } from './LocaleProvider';
import { accountDashboard, useSession } from './SessionProvider';
import { api } from '../lib/api';

const navigationItems = [
  { id: 'home', label: 'Գլխավոր', href: '/' },
  { id: 'topics', label: 'Թեմաներ', href: '/courses' },
  {
    id: 'ai-features',
    label: 'AI հնարավորություններ',
    href: '/features',
  },
  { id: 'tests', label: 'Թեստեր', href: '/tests' },
] as const;
type NavigationId = (typeof navigationItems)[number]['id'];
function routeNavigation(path: string): NavigationId | null {
  if (path === '/tests' || path.startsWith('/tests/')) return 'tests';
  if (path === '/') return 'home';
  if (path === '/features') return 'ai-features';
  if (
    path === '/courses' ||
    path.startsWith('/courses/') ||
    path.startsWith('/learn/')
  )
    return 'topics';
  return null;
}
export function Header() {
  const { t, text, locale } = useTranslations();
  const pathname = usePathname();
  const { user, status, refresh } = useSession();
  const [accountError, setAccountError] = useState('');
  const account = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const active = routeNavigation(pathname);
  useEffect(() => {
    const nav = navigation.current;
    if (!nav) return;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const link = nav.querySelector<HTMLElement>('.is-active');
      nav.dataset.indicator = link ? 'visible' : 'hidden';
      if (!link) return;
      const bounds = nav.getBoundingClientRect();
      const target = link.getBoundingClientRect();
      nav.style.setProperty('--indicator-x', `${target.left - bounds.left}px`);
      nav.style.setProperty(
        '--indicator-y',
        `${target.bottom - bounds.top - 3}px`,
      );
      nav.style.setProperty('--indicator-width', `${target.width}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    void document.fonts.ready.then(measure);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [active, locale, open]);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 12);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
    };
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    const desktop = window.matchMedia('(min-width: 1201px)');
    const resize = () => {
      if (desktop.matches) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    desktop.addEventListener('change', resize);
    return () => {
      document.removeEventListener('pointerdown', outside);
      desktop.removeEventListener('change', resize);
    };
  }, [open]);
  useEffect(() => {
    if (account.current) account.current.open = false;
    const outside = (event: PointerEvent) => {
      if (account.current && !account.current.contains(event.target as Node))
        account.current.open = false;
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [pathname]);
  return (
    <>
    {/* Give Next a normal-flow scroll target before the sticky header. Zero
        height preserves layout and keeps the header's sticky containing block. */}
    <div aria-hidden="true" data-route-scroll-target style={{ height: 0 }} />
    <header
      ref={header}
      className={'header premium-header' + (scrolled ? ' is-scrolled' : '')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && account.current?.open) {
          account.current.open = false;
          account.current.querySelector('summary')?.focus();
        }
        if (event.key === 'Escape' && open) {
          setOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="header-inner">
        <button
          ref={menuButton}
          type="button"
          className="menu-toggle"
          disabled={!hydrated}
          aria-label={open ? t('Header.003') : t('Header.004')}
          aria-expanded={open}
          aria-controls="navigation"
          onClick={() => setOpen(!open)}
        >
          <span className="hamburger" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>{t('Header.005')}</span>
        </button>
        <nav
          ref={navigation}
          id="navigation"
          className={open ? 'navigation open' : 'navigation'}
          aria-label={t('Header.006')}
        >
          {navigationItems.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={active === item.id ? 'nav-link is-active' : 'nav-link'}
              aria-current={active === item.id ? 'page' : undefined}
              onClick={() => {
                setOpen(false);
              }}
            >
              {text(item.label)}
            </a>
          ))}
          <span className="nav-active-indicator" aria-hidden="true" />
          {!user && (
            <a
              className="header-register mobile-register"
              href="/register"
              onClick={() => setOpen(false)}
            >
              {t('auth.register')}
            </a>
          )}
        </nav>
        <div className="nav-actions header-controls">
          {user ? (
            <details className="header-account" ref={account}>
              <summary aria-label={t('auth.account')}>
                <span>{user.firstName}</span>
                <span aria-hidden="true">⌄</span>
              </summary>
              <nav className="account-dropdown" aria-label={t('auth.account')}>
                <a href={accountDashboard(user.role)}>{t('auth.dashboard')}</a>
                <a href="/learn/courses">{t('auth.courses')}</a>
                <a
                  href={accountDashboard(user.role).replace(
                    '/dashboard',
                    '/profile',
                  )}
                >
                  {t('auth.settings')}
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api('/auth/logout', { method: 'POST', body: '{}' });
                      await refresh();
                      window.dispatchEvent(new Event('armtec-auth-change'));
                      location.assign('/');
                    } catch (error) {
                      setAccountError((error as Error).message);
                    }
                  }}
                >
                  {t('auth.logout')}
                </button>
                {accountError && (
                  <p className="error" role="alert">
                    {text(accountError)}
                  </p>
                )}
              </nav>
            </details>
          ) : (
            <div
              className="header-auth-buttons"
              data-loading={status === 'loading'}
            >
              <a
                className="header-login"
                href="/login"
                onClick={() => setOpen(false)}
              >
                {t('auth.login')}
              </a>
              <a
                className="header-register desktop-register"
                href="/register"
                onClick={() => setOpen(false)}
              >
                {t('auth.register')}
              </a>
            </div>
          )}
          <LanguageSwitcher />
        </div>
      </div>
    </header>
    </>
  );
}

function FooterContactIcon({ kind }: { kind: 'phone' | 'mail' | 'pin' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {kind === 'phone' ? (
        <path d="M5 3h4l2 5-3 2a15 15 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z" />
      ) : kind === 'mail' ? (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </>
      ) : (
        <>
          <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="2.5" />
        </>
      )}
    </svg>
  );
}

export function Footer() {
  const { t } = useTranslations();
  const mapsUrl =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent('4 Yerevanyan Street, Ashtarak, Armenia');
  return (
    <footer>
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link className="brand" href="/">
            ArmTec AI Learning
          </Link>
          <p>{t('Header.008')}</p>
        </div>
        <nav className="footer-navigation" aria-label={t('Header.009')}>
          <h2 className="footer-title">{t('Footer.links')}</h2>
          <Link href="/contact">{t('Header.011')}</Link>
          <Link href="/privacy">{t('Header.012')}</Link>
          <Link href="/terms">{t('Header.013')}</Link>
        </nav>
        <section
          className="footer-contact"
          aria-labelledby="footer-contact-title"
        >
          <h2 id="footer-contact-title" className="footer-title">
            {t('Footer.contactTitle')}
          </h2>
          <a className="footer-contact-row" href="tel:+37477135349">
            <span className="footer-contact-icon">
              <FooterContactIcon kind="phone" />
            </span>
            <span className="footer-contact-copy">
              <span className="footer-contact-label">{t('Footer.phone')}</span>
              <span>077135349</span>
            </span>
          </a>
          <a className="footer-contact-row" href="mailto:armteq2025@gmail.com">
            <span className="footer-contact-icon">
              <FooterContactIcon kind="mail" />
            </span>
            <span className="footer-contact-copy">
              <span className="footer-contact-label">{t('Footer.email')}</span>
              <span>armteq2025@gmail.com</span>
            </span>
          </a>
          <a
            className="footer-contact-row"
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="footer-contact-icon">
              <FooterContactIcon kind="pin" />
            </span>
            <span className="footer-contact-copy">
              <span className="footer-contact-label">
                {t('Footer.addressLabel')}
              </span>
              <span>{t('Footer.address')}</span>
            </span>
          </a>
        </section>
        <p className="fine footer-note">{t('Header.014')}</p>
      </div>
    </footer>
  );
}
