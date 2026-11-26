import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { LocaleProvider, LocalizedText } from '../components/LocaleProvider';
import { SessionProvider } from '../components/SessionProvider';
import { getLocale } from '../lib/server-locale';
import { translator } from '../lib/locale';
import './globals.css';
import './motion.css';
import './learning.css';
import './gradients.css';
import './header.css';
import './cinematic-hero.css';
import './localization.css';
import './auth.css';
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = translator(locale);
  return {
    title: {
      default: t('layout.001'),
      template: '%s | ArmTec AI Learning',
    },
    description: t('layout.002'),
    openGraph: {
      title: 'ArmTec AI Learning',
      description: t('layout.003'),
      locale: { hy: 'hy_AM', en: 'en_US', ru: 'ru_RU' }[locale],
      type: 'website',
    },
  };
}
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <LocaleProvider initialLocale={locale}>
          <SessionProvider
            hasSessionCookie={Boolean((await cookies()).get('armtec_session'))}
          >
            <a className="skip" href="#main">
              <LocalizedText value="Անցնել բովանդակությանը" />
            </a>
            {children}
          </SessionProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
