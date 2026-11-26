'use client';
import { useTranslations } from './LocaleProvider';
import { publicTitles } from '../lib/public-titles';
import {
  FeaturesIntroduction,
  FeaturesDetails,
} from './features/FeaturesContent';
export function PublicPage({ slug }: { slug: string }) {
  const { t, text } = useTranslations();
  if (slug === 'features')
    return (
      <>
        <FeaturesIntroduction />
        <article className="container public-page features-information">
          <FeaturesDetails />
        </article>
      </>
    );
  return (
    <>
      <article className="container public-page">
        <div className="eyebrow">ARMTEC AI LEARNING</div>
        <h1>{text(publicTitles[slug])}</h1>
        {slug === 'how-it-works' ? (
          <ol>
            {[
              t('PublicPage.012'),
              t('PublicPage.013'),
              t('PublicPage.014'),
              t('PublicPage.015'),
            ].map((s) => (
              <li key={s}>{text(s)}</li>
            ))}
          </ol>
        ) : slug === 'faq' ? (
          <>
            {[
              [t('PublicPage.016'), t('PublicPage.017')],
              [t('PublicPage.018'), t('PublicPage.019')],
              [t('PublicPage.020'), t('PublicPage.021')],
              [t('PublicPage.022'), t('PublicPage.023')],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{text(q)}</summary>
                <p>{text(a)}</p>
              </details>
            ))}
          </>
        ) : slug === 'contact' ? (
          <>
            <p>{t('PublicPage.024')}</p>
            <p>{t('PublicPage.025')}</p>
          </>
        ) : slug === 'privacy' ? (
          <>
            <h2>{t('PublicPage.026')}</h2>
            <p>{t('PublicPage.027')}</p>
            <h2>{t('PublicPage.028')}</h2>
            <p>{t('PublicPage.029')}</p>
            <h2>{t('PublicPage.030')}</h2>
            <p>{t('PublicPage.031')}</p>
          </>
        ) : slug === 'terms' ? (
          <>
            <p>{t('PublicPage.032')}</p>
            <p>{t('PublicPage.033')}</p>
            <p>{t('PublicPage.034')}</p>
          </>
        ) : (
          <p className="notice">{t('PublicPage.035')}</p>
        )}
      </article>
    </>
  );
}
