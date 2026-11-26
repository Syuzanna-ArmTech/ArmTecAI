'use client';
import { useTranslations } from '../components/LocaleProvider';
import { Header, Footer } from '../components/Header';
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t } = useTranslations();
  return (
    <>
      <Header />
      <main id="main" className="container public-page">
        <h1>{t('error.001')}</h1>
        <p>{t('error.002')}</p>
        <button className="button" onClick={reset}>
          {t('error.003')}
        </button>
      </main>
      <Footer />
    </>
  );
}
