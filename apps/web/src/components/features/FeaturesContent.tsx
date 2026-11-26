'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from '../LocaleProvider';
import { RobotFallback } from './RobotFallback';
import { dictionaries } from '../../lib/locale';
import './features.css';

const RobotScene = dynamic(() => import('./RobotScene'), {
  ssr: false,
  loading: () => (
    <div className="feature-robot-scene" aria-hidden="true">
      <RobotFallback />
    </div>
  ),
});

const workflowIllustrations = [
  'course-dashboard',
  'assignment-workspace',
  'learning-progress',
  'ai-learning-assistant',
];

export function FeaturesIntroduction() {
  const { t } = useTranslations();
  return (
    <>
      <section className="features-hero" aria-labelledby="features-hero-title">
        <div className="features-hero-inner">
          <div className="features-hero-copy">
            <h1 id="features-hero-title">
              {t('Features.headlineStart')}{' '}
              <em>{t('Features.headlineAccent')}</em>
            </h1>
            <p>{t('Features.description')}</p>
            <div className="features-hero-actions">
              <Link className="button" href="/register">
                {t('Features.start')}
              </Link>
              <a className="features-discover" href="#ai-workflow">
                {t('Features.discover')} <span aria-hidden="true">↓</span>
              </a>
            </div>
            <p className="features-visual-note">{t('Features.visualNote')}</p>
          </div>
          <RobotScene />
        </div>
      </section>
      <section
        className="container public-page feature-workflow"
        id="ai-workflow"
        aria-labelledby="ai-workflow-title"
      >
        <h2 id="ai-workflow-title">{t('Features.workflowTitle')}</h2>
        <ol className="feature-workflow-list">
          {[1, 2, 3, 4, 5, 6].map((step) => (
            <li key={step}>
              {step <= workflowIllustrations.length ? (
                <div className="feature-workflow-visual">
                  <span className="feature-step-number" aria-hidden="true">
                    0{step}
                  </span>
                  <img
                    src={`/assets/features/${workflowIllustrations[step - 1]}.svg`}
                    alt={t(`Features.step${step}ImageAlt`)}
                    width={600}
                    height={300}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              ) : (
                <span className="feature-step-number" aria-hidden="true">
                  0{step}
                </span>
              )}
              <div>
                <h3>{t(`Features.step${step}Title`)}</h3>
                <p>{t(`Features.step${step}Body`)}</p>
                {step === 1 && (
                  <Link href="/courses" className="feature-text-link">
                    {t('Features.coursesLink')}
                    <span className="feature-workflow-arrow" aria-hidden="true">
                      →
                    </span>
                  </Link>
                )}
                {step === 5 && (
                  <ul className="feature-hint-levels">
                    {[1, 2, 3].map((level) => (
                      <li key={level}>{t(`Features.hint${level}`)}</li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

const capabilityIcons: Record<string, string> = {
  errors:
    'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M12 8v5m0 3h.01',
  personal:
    'M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H4V4Zm9 3a3 3 0 0 1 3-3h4v15h-3a4 4 0 0 0-4 2',
  hints: 'M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3Z',
  skills: 'M6 3h12v18l-6-4-6 4V3Z',
  adaptive:
    'M5 18a2 2 0 1 0 0 .01M5 16V8a4 4 0 0 1 4-4h1m4 0h6m-3-3 3 3-3 3M9 18h7a4 4 0 0 0 0-8h-2',
  teacher:
    'M9 4H6a2 2 0 0 0-2 2v14h16V6a2 2 0 0 0-2-2h-3M9 2h6v4H9V2Zm-1 11 3 3 5-6',
};

function CapabilityIcon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={capabilityIcons[name]} />
    </svg>
  );
}

export function FeaturesDetails() {
  const { t, locale } = useTranslations();
  const exampleText = (key: string) => {
    const value = dictionaries[locale][key];
    return typeof value === 'string' &&
      value.trim() &&
      !/^(undefined|null)$/i.test(value.trim())
      ? t(key)
      : t('Features.exampleUnavailable');
  };
  return (
    <>
      <section
        className="feature-real-applications"
        aria-labelledby="feature-applications-title"
      >
        <h2 id="feature-applications-title">{t('Features.supportTitle')}</h2>
        <p>{t('Features.supportIntro')}</p>
        <dl className="feature-capabilities">
          {['errors', 'personal', 'hints'].map((key) => (
            <div key={key}>
              <dt>
                <span className="feature-capability-icon">
                  <CapabilityIcon name={key} />
                </span>
                <span>{t(`Features.${key}Title`)}</span>
              </dt>
              <dd>{t(`Features.${key}Body`)}</dd>
            </div>
          ))}
        </dl>
        <p className="notice features-implementation-note">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v6m0-10v2" />
          </svg>
          <span>{t('Features.runnerNote')}</span>
        </p>
      </section>
      <section
        className="feature-progress"
        aria-labelledby="feature-progress-title"
      >
        <h2 id="feature-progress-title">{t('Features.progressTitle')}</h2>
        <dl className="feature-capabilities">
          {['skills', 'adaptive', 'teacher'].map((key) => (
            <div key={key}>
              <dt>
                <span className="feature-capability-icon">
                  <CapabilityIcon name={key} />
                </span>
                <span>{t(`Features.${key}Title`)}</span>
              </dt>
              <dd>{t(`Features.${key}Body`)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section
        className="feature-example"
        aria-labelledby="feature-example-title"
      >
        <div className="feature-example-copy">
          <p className="feature-demo-label">{t('Features.demoLabel')}</p>
          <h2 id="feature-example-title">{t('Features.exampleTitle')}</h2>
          <p>{exampleText('Features.exampleIntro')}</p>
          <p className="feature-example-note">
            {exampleText('Features.demoNote')}
          </p>
          <Link className="feature-text-link" href="/courses/javascript/arrays">
            {t('Features.lessonLink')} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div
          className="feature-example-demo"
          role="group"
          aria-label={t('Features.exampleCodeLabel')}
        >
          <div className="feature-example-code-label">
            <span>{t('Features.beforeLabel')}</span>
            <span>JavaScript</span>
          </div>
          <pre>
            <code>
              {
                'const scores = [1, 2, 3];\nconst next = scores.map(score => {\n  score + 1;\n});'
              }
            </code>
          </pre>
          <blockquote>{exampleText('Features.exampleHint')}</blockquote>
          <div className="feature-example-code-label">
            <span>{t('Features.afterLabel')}</span>
            <span>JavaScript</span>
          </div>
          <pre>
            <code>
              {'const next = scores.map(score => score + 1);\n// [2, 3, 4]'}
            </code>
          </pre>
        </div>
      </section>
    </>
  );
}
