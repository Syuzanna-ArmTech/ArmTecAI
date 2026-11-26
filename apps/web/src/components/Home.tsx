'use client';
import { useTranslations } from './LocaleProvider';
import Link from 'next/link';
import { CinematicHero } from './cinematic/CinematicHero';
import { HomepageMotion } from './HomepageMotion';
export function Home() {
  const { t, text } = useTranslations();
  return (
    <HomepageMotion>
      <CinematicHero />
      <div className="gradient-light">
        <section className="container section" id="journey">
          <div className="section-heading">
            <h2>
              {t('Home.006')} {t('Home.007')}
            </h2>
          </div>
          <div className="steps">
            {[
              [t('Home.009'), t('Home.010')],
              [t('Home.011'), t('Home.012')],
              [t('Home.013'), t('Home.014')],
              [t('Home.015'), t('Home.016')],
            ].map(([title, desc], i) => (
              <article key={title}>
                <span className="step-number">0{text(i + 1)}</span>
                <h3>{text(title)}</h3>
                <p>{text(desc)}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
      <section className="surface-section gradient-dark tone-dark">
        <div className="container analytics-preview">
          <div>
            <div className="eyebrow">{t('Home.033')}</div>
            <h2>
              {t('Home.034')}
              <br />
              {t('Home.035')}
            </h2>
            <p>{t('Home.036')}</p>
            <Link href="/register" className="text-button">
              {t('Home.037')}
            </Link>
          </div>
          <div className="skill-preview card">
            <span className="pill">{t('Home.038')}</span>
            <h3>{t('AppShell.002')}</h3>
            {[
              [t('textures.006'), 80],
              [t('textures.007'), 55],
              [t('textures.008'), 30],
            ].map(([name, value]) => (
              <div className="skill-row" key={name}>
                <div>
                  <span>{text(name)}</span>
                  <strong>{value} / 100</strong>
                </div>
                <progress value={value} max="100" aria-label={String(name)} />
              </div>
            ))}
            <p className="fine">{t('Home.039')}</p>
          </div>
        </div>
      </section>
      <div className="gradient-light">
        <section className="container section teacher-preview">
          <div className="teacher-note">
            <h2>
              {t('Home.041')}
              <br />
              {t('Home.042')}
            </h2>
            <p>{t('Home.043')}</p>
            <Link href="/features" className="button secondary">
              {t('Home.044')}
            </Link>
          </div>
          <div className="teacher-quote">
            <span className="large-number">01 → 02</span>
            <h3>{t('Home.045')}</h3>
            <p>{t('Home.046')}</p>
          </div>
        </section>
      </div>
    </HomepageMotion>
  );
}
