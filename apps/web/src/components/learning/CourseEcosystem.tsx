'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from '../LocaleProvider';
import './course-ecosystem.css';

// Each object follows its own ellipse in actual CSS perspective space.
// Labels stay camera-facing instead of rotating with an orbital parent.
const courses = [
  { slug: 'javascript', label: 'JavaScript', phase: -2.64, speed: 0.105 },
  { slug: 'nodejs', label: 'Node.js', phase: -1.36, speed: -0.083 },
  { slug: 'reactjs', label: 'React', phase: -0.08, speed: 0.093 },
  { slug: 'smm', label: 'SMM', phase: 2.42, speed: -0.073 },
  { slug: 'graphic-design', label: 'Design', phase: 1.16, speed: 0.068 },
] as const;

function CourseSymbol({ slug }: { slug: string }) {
  if (slug === 'javascript') return <span className="ecosystem-js">JS</span>;
  return (
    <svg viewBox="0 0 64 48" fill="none" aria-hidden="true">
      {slug === 'nodejs' ? (
        <>
          <path d="M32 3 51 14v21L32 46 13 35V14Z" />
          <rect x="23" y="14" width="18" height="8" rx="2" />
          <rect x="23" y="27" width="18" height="8" rx="2" />
          <path d="M27 18h2m-2 13h2m4-13h4m-4 13h4" />
        </>
      ) : slug === 'reactjs' ? (
        <g className="ecosystem-atom">
          <ellipse cx="32" cy="24" rx="27" ry="10" />
          <ellipse
            cx="32"
            cy="24"
            rx="27"
            ry="10"
            transform="rotate(60 32 24)"
          />
          <ellipse
            cx="32"
            cy="24"
            rx="27"
            ry="10"
            transform="rotate(120 32 24)"
          />
          <circle cx="32" cy="24" r="4" fill="currentColor" stroke="none" />
        </g>
      ) : slug === 'smm' ? (
        <>
          <path d="m12 21 30-10v25L12 29Zm8 10 4 12h8l-5-14M48 18l8-5m-8 12h11m-11 7 8 5" />
          <path d="M12 21H7v8h5" />
        </>
      ) : (
        <>
          <path d="m32 4 26 13-26 13L6 17ZM8 25l24 12 24-12M8 33l24 12 24-12" />
          <path d="m32 10 6 7-6 7-6-7Z" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export function CourseEcosystem({ basePath }: { basePath: string }) {
  const root = useRef<HTMLDivElement>(null);
  const { t } = useTranslations();

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const objects = Array.from(
      el.querySelectorAll<HTMLElement>('.ecosystem-course'),
    );
    const hub = el.querySelector<HTMLElement>('.ecosystem-hub')!;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0,
      last = 0,
      time = 0,
      visible = true,
      disposed = false;
    let pointerX = 0,
      pointerY = 0,
      smoothX = 0,
      smoothY = 0;

    function draw() {
      el!.dataset.ready = 'true';
      el!.dataset.motion = media.matches
        ? 'static'
        : visible && !document.hidden
          ? 'running'
          : 'paused';
      objects.forEach((object, i) => {
        const course = courses[i];
        const angle = course.phase + time * course.speed;
        const x = Math.cos(angle) * (190 + i * 2);
        const y = Math.sin(angle) * 143 + Math.sin(time * 0.65 + i) * 5;
        const z = Math.sin(angle + i * 0.22) * 58;
        object.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${(Math.sin(time * 0.4 + i) * 5).toFixed(2)}deg) rotateY(${(Math.cos(time * 0.3 + i) * 7).toFixed(2)}deg)`;
        object.dataset.depth = z.toFixed(2);
      });
      hub.style.transform = `translateZ(0) rotateX(${(Math.sin(time * 0.3) * 4).toFixed(2)}deg) rotateY(${(Math.sin(time * 0.25) * 8).toFixed(2)}deg)`;
      el!.style.setProperty('--parallax-x', `${smoothX.toFixed(2)}deg`);
      el!.style.setProperty('--parallax-y', `${smoothY.toFixed(2)}deg`);
    }
    function tick(now: number) {
      frame = 0;
      if (disposed) return;
      // A preference change can be observed by a frame before its change event.
      // Apply the static pose immediately, rather than stopping on a stale pose.
      if (media.matches) {
        sync();
        return;
      }
      if (!visible || document.hidden) {
        draw();
        return;
      }
      if (last) time += Math.min((now - last) / 1000, 0.05);
      last = now;
      smoothX += (pointerX - smoothX) * 0.045;
      smoothY += (pointerY - smoothY) * 0.045;
      draw();
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (media.matches) {
        time = 0;
        pointerX = pointerY = smoothX = smoothY = 0;
      }
      draw();
      if (!media.matches && visible && !document.hidden)
        frame = requestAnimationFrame(tick);
    }
    const resize = new ResizeObserver(([entry]) => {
      el.style.setProperty(
        '--ecosystem-scale',
        String(entry.contentRect.width / 580),
      );
    });
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    function pointer(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || media.matches) return;
      const box = el!.getBoundingClientRect();
      pointerY = ((event.clientX - box.left) / box.width - 0.5) * 7;
      pointerX = -((event.clientY - box.top) / box.height - 0.5) * 5;
    }
    function leave() {
      pointerX = pointerY = 0;
    }
    resize.observe(el);
    intersection.observe(el);
    media.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    el.addEventListener('pointermove', pointer);
    el.addEventListener('pointerleave', leave);
    sync();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      media.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      el.removeEventListener('pointermove', pointer);
      el.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div
      ref={root}
      className="course-ecosystem"
      role="group"
      aria-label={t('Academy.catalog')}
      data-renderer="css-3d"
      data-motion="static"
    >
      <div className="ecosystem-aura" aria-hidden="true" />
      <div className="ecosystem-perspective">
        <div className="ecosystem-world">
          <div
            className="ecosystem-track ecosystem-track-blue"
            aria-hidden="true"
          />
          <div
            className="ecosystem-track ecosystem-track-orange"
            aria-hidden="true"
          />
          <div className="ecosystem-hub">
            <div className="ecosystem-hub-layer" aria-hidden="true" />
            <div className="ecosystem-hub-glass" aria-hidden="true" />
            <div className="ecosystem-hub-core">
              <span className="ecosystem-hub-mark" aria-hidden="true">
                A<span />
              </span>
              <span>ArmTec</span>
              <small>Learning</small>
            </div>
          </div>
          {courses.map((course) => (
            <div
              key={course.slug}
              className={`ecosystem-course ecosystem-${course.slug}`}
              data-course={course.slug}
              style={{
                transform: `translate3d(${Math.cos(course.phase) * 190}px, ${Math.sin(course.phase) * 143}px, 0px)`,
              }}
            >
              <Link
                href={`${basePath}/${course.slug}`}
                className="ecosystem-card"
                aria-label={
                  course.slug === 'graphic-design'
                    ? `${t('Academy.category.design')} — Graphic Design`
                    : course.label
                }
              >
                <span className="ecosystem-course-icon" aria-hidden="true">
                  <CourseSymbol slug={course.slug} />
                </span>
                <span className="ecosystem-course-label">{course.label}</span>
                <span className="ecosystem-card-edge" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </div>
      <div className="ecosystem-floor" aria-hidden="true" />
    </div>
  );
}
