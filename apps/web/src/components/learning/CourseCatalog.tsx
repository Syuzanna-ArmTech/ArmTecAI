'use client';
import { useTranslations } from '../LocaleProvider';
import { AcademyCatalog } from './Academy';
import { CourseEcosystem } from './CourseEcosystem';

export function CourseCatalog({
  basePath,
}: {
  basePath: string;
  localOnly: boolean;
}) {
  const { t } = useTranslations();
  return (
    <div className="course-catalog">
      <section
        className="learning-heading courses-hero"
        aria-labelledby="courses-hero-title"
      >
        <div className="courses-hero-inner">
          <div className="courses-hero-grid">
            <div className="courses-hero-copy">
              <h1 id="courses-hero-title">
                {t('CourseCatalog.002')}
                <br />
                <em>{t('CourseCatalog.003')}</em>
              </h1>
              <p>{t('CourseCatalog.004')}</p>
            </div>
            <CourseEcosystem basePath={basePath} />
          </div>
        </div>
      </section>
      <div className="learning-container course-catalog-content">
        <AcademyCatalog basePath={basePath} />
      </div>
    </div>
  );
}
