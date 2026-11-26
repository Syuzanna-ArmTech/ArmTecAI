'use client';
import { useEffect, useRef } from 'react';

export function HomepageMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = root.current;
    if (!host || !('IntersectionObserver' in window)) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let observer: IntersectionObserver | null = null;
    const update = () => {
      observer?.disconnect();
      host.removeAttribute('data-motion-ready');
      if (preference.matches) return;
      const elements = host.querySelectorAll<HTMLElement>(
        '.section-heading, .steps article, .analytics-preview > div, .teacher-preview > div',
      );
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            if (entry.isIntersecting) {
              entry.target.setAttribute('data-revealed', 'true');
              observer?.unobserve(entry.target);
            }
        },
        { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
      );
      elements.forEach((element, index) => {
        element.dataset.reveal = '';
        element.style.setProperty('--reveal-delay', `${(index % 4) * 65}ms`);
        observer?.observe(element);
      });
      host.setAttribute('data-motion-ready', 'true');
    };
    update();
    preference.addEventListener('change', update);
    return () => {
      observer?.disconnect();
      host.removeAttribute('data-motion-ready');
      preference.removeEventListener('change', update);
    };
  }, []);
  return (
    <div ref={root} className="home-experience">
      {children}
    </div>
  );
}
