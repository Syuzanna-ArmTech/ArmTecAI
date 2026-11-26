'use client';
import { useTranslations } from '../LocaleProvider';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { HeroFallback } from './HeroFallback';
import { emptySnapshot } from './webgl/textures';
const LaptopScene3D = dynamic(() => import('./LaptopScene3D'), {
  ssr: false,
  loading: () => <HeroFallback />,
});
export function CinematicHero() {
  const { t, locale } = useTranslations();
  const [visible, setVisible] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!scene.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(scene.current);
    return () => observer.disconnect();
  }, []);
  return (
    <section id="home" className="hero-section cinematic-hero tone-dark">
      <div className="hero container cinematic-grid">
        <div className="hero-copy">
          <h1>
            <span>{t('CinematicHero.002')}</span>
            <em>{t('CinematicHero.003')}</em>
          </h1>
          <p>{t('CinematicHero.004')}</p>
          <div className="hero-actions">
            <Link className="button" href="/register">
              {t('CinematicHero.005')}
              <span aria-hidden="true">↗</span>
            </Link>
            <Link className="button secondary" href="/how-it-works">
              {t('CinematicHero.006')}
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <div className="cinematic-visual" ref={scene}>
          {visible ? (
            <LaptopScene3D snapshot={{ ...emptySnapshot, locale }} />
          ) : (
            <HeroFallback />
          )}
        </div>
      </div>
    </section>
  );
}
