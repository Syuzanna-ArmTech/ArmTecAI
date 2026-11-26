'use client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from '../LocaleProvider';
import { createRobotRenderer } from './robot-renderer';
import { RobotFallback } from './RobotFallback';

export default function RobotScene() {
  const { t } = useTranslations();
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createRobotRenderer> | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>(
    'loading',
  );
  useEffect(() => {
    if (!host.current || !canvas.current) return;
    const element = host.current,
      media = matchMedia('(prefers-reduced-motion: reduce)');
    let renderer: ReturnType<typeof createRobotRenderer>;
    try {
      renderer = createRobotRenderer(canvas.current, () => {
        engine.current?.dispose();
        engine.current = null;
        setState('fallback');
      });
      engine.current = renderer;
    } catch {
      setState('fallback');
      return;
    }
    const size = new ResizeObserver(([entry]) =>
      renderer.resize(entry.contentRect.width, entry.contentRect.height),
    );
    size.observe(element);
    let intersects = true;
    const visibility = () => {
      const visible = intersects && !document.hidden;
      element.dataset.motion = media.matches
        ? 'static'
        : visible
          ? 'running'
          : 'paused';
      renderer.setVisible(visible);
    };
    const preference = () => {
      renderer.setReduced(media.matches);
      visibility();
    };
    const observer = new IntersectionObserver(([entry]) => {
      intersects = entry.isIntersecting;
      visibility();
    });
    observer.observe(element);
    media.addEventListener('change', preference);
    document.addEventListener('visibilitychange', visibility);
    renderer.resize(element.clientWidth, element.clientHeight);
    preference();
    setState('ready');
    return () => {
      engine.current = null;
      size.disconnect();
      observer.disconnect();
      media.removeEventListener('change', preference);
      document.removeEventListener('visibilitychange', visibility);
      renderer.dispose();
    };
  }, []);
  return (
    <div
      ref={host}
      className="feature-robot-scene"
      data-state={state}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse') return;
        const box = event.currentTarget.getBoundingClientRect();
        engine.current?.setPointer(
          ((event.clientX - box.left) / box.width) * 2 - 1,
          1 - ((event.clientY - box.top) / box.height) * 2,
        );
      }}
      onPointerLeave={() => engine.current?.setPointer(0, 0)}
    >
      {state !== 'ready' && (
        <div role="img" aria-label={t('Features.robotLabel')}>
          <RobotFallback />
        </div>
      )}
      {state !== 'fallback' && (
        <canvas
          ref={canvas}
          className="feature-robot-canvas"
          role="img"
          aria-label={t('Features.robotLabel')}
        />
      )}
      <div
        className="feature-robot-symbol feature-robot-symbol-ai"
        aria-hidden="true"
      >
        AI
      </div>
      <div
        className="feature-robot-symbol feature-robot-symbol-code"
        aria-hidden="true"
      >
        &lt;/&gt;
      </div>
      <div
        className="feature-robot-symbol feature-robot-symbol-progress"
        aria-hidden="true"
      >
        <svg viewBox="0 0 44 36" fill="none">
          <path d="M7 28V17m10 11V11m10 17V6M5 31h31m-2-19 4-4-4-4" />
          <path d="m7 17 10-6 10-5" opacity=".5" />
          <g fill="currentColor" stroke="none">
            <circle cx="7" cy="17" r="2" />
            <circle cx="17" cy="11" r="2" />
            <circle cx="27" cy="6" r="2" />
          </g>
        </svg>
      </div>
    </div>
  );
}
