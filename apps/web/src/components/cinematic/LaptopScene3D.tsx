'use client';
import { useTranslations } from '../LocaleProvider';

import { useEffect, useRef, useState } from 'react';
import { createLaptopRenderer } from './webgl/renderer';
import type { HeroSnapshot } from './webgl/textures';
import { HeroFallback } from './HeroFallback';

export default function LaptopScene3D({
  snapshot,
}: {
  snapshot: HeroSnapshot;
}) {
  const { t } = useTranslations();
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof createLaptopRenderer> | null>(null);
  const latest = useRef(snapshot);
  latest.current = snapshot;
  const [failed, setFailed] = useState(false),
    [ready, setReady] = useState(false);
  useEffect(() => {
    if (!canvas.current || !host.current) return;
    const element = host.current,
      media = matchMedia('(prefers-reduced-motion: reduce)');
    let controller: ReturnType<typeof createLaptopRenderer>;
    try {
      controller = createLaptopRenderer(
        canvas.current,
        latest.current,
        element.clientWidth < 550,
        () => {
          engine.current?.dispose();
          setFailed(true);
        },
      );
      engine.current = controller;
    } catch (error) {
      if (process.env.NODE_ENV === 'development')
        console.warn(
          'Hero renderer unavailable:',
          error instanceof Error ? error.message : 'unknown',
        );
      setFailed(true);
      return;
    }
    const preference = () => {
      controller.setMotion(!media.matches, media.matches);
    };
    preference();
    media.addEventListener('change', preference);
    const size = new ResizeObserver(([entry]) => {
      controller.resize(entry.contentRect.width, entry.contentRect.height);
    });
    size.observe(element);
    let intersecting = true;
    const visibility = () =>
      controller.setVisible(intersecting && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        intersecting = entry.isIntersecting;
        visibility();
      },
      { rootMargin: '80px' },
    );
    observer.observe(element);
    document.addEventListener('visibilitychange', visibility);
    setReady(true);
    return () => {
      engine.current = null;
      size.disconnect();
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      media.removeEventListener('change', preference);
      controller.dispose();
    };
  }, []);
  useEffect(() => {
    engine.current?.setSnapshot(snapshot);
  }, [snapshot]);
  return (
    <div
      className="laptop-scene"
      ref={host}
      onPointerMove={(event) => {
        const r = event.currentTarget.getBoundingClientRect();
        engine.current?.setPointer(
          ((event.clientX - r.left) / r.width) * 2 - 1,
          1 - ((event.clientY - r.top) / r.height) * 2,
        );
      }}
      onPointerLeave={() => engine.current?.setPointer(0, 0)}
    >
      {(!ready || failed) && <HeroFallback />}
      {!failed && (
        <canvas
          ref={canvas}
          className={ready ? 'scene-canvas ready' : 'scene-canvas'}
          role="img"
          aria-label={t('LaptopScene3D.001')}
        />
      )}
    </div>
  );
}
