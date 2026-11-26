'use client';
import { useTranslations } from '../LocaleProvider';
import { useId } from 'react';
export function HeroFallback() {
  const { t, text } = useTranslations();
  const id = useId().replace(/:/g, '');
  return (
    <div className="hero-3d-fallback">
      <svg viewBox="0 0 800 620" role="img" aria-label={t('HeroFallback.001')}>
        <defs>
          <linearGradient id={id}>
            <stop stopColor="#123B8A" />
            <stop offset="1" stopColor="#06152F" />
          </linearGradient>
        </defs>
        <ellipse
          cx="420"
          cy="480"
          rx="270"
          ry="68"
          fill="none"
          stroke="#1685FF"
          strokeWidth="3"
        />
        <ellipse
          cx="420"
          cy="480"
          rx="240"
          ry="50"
          fill="none"
          stroke="#FF792C"
          strokeWidth="5"
        />
        <g transform="translate(180 130) rotate(-6 240 160)">
          <rect
            width="460"
            height="290"
            rx="14"
            fill={`url(#${id})`}
            stroke="#5a80ac"
            strokeWidth="3"
          />
          <rect x="15" y="16" width="430" height="255" rx="5" fill="#06152F" />
          <text x="38" y="53" fill="white" fontSize="20">
            ArmTec AI Learning
          </text>
          <g fill="#94caff" fontFamily="monospace" fontSize="17">
            <text x="38" y="108">
              function buildFuture(skills) {text('{')}
            </text>
            <text x="52" y="145">
              return skills.map(s =&gt; s + 1);
            </text>
            <text x="38" y="181">
              {text('}')}
            </text>
            <text x="38" y="226" fill="#ff9970">
              console.log([2, 3, 4]);
            </text>
          </g>
          <path d="M0 290H460L510 370H-50Z" fill="#193860" stroke="#6484a9" />
          <path d="M35 305H425L450 340H10Z" fill="#071a34" />
        </g>
        <g fill="white" fontSize="24" fontWeight="700">
          <text x="110" y="100">
            HTML
          </text>
          <text x="610" y="140">
            CSS
          </text>
          <text x="680" y="350">
            JS
          </text>
          <text x="100" y="385">
            AI
          </text>
        </g>
      </svg>
    </div>
  );
}
