'use client';
import { useTranslations } from '../components/LocaleProvider';
import Link from 'next/link';
import { Header, Footer } from '../components/Header';
export default function NotFound() {
  const { t } = useTranslations();
  return (
    <>
      <Header />
      <main id="main" className="container public-page">
        <h1>{t('not_found.001')}</h1>
        <p>{t('not_found.002')}</p>
        <Link href="/" className="button">
          {t('not_found.003')}
        </Link>
      </main>
      <Footer />
    </>
  );
}
