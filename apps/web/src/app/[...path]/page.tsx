import { AcademyPage, AcademyStaff, ProgrammingQuizAdmin, AuthForm, PublicPage, DataView, TaskWorkspace, TaskForm, CourseCatalog, SampleCoursePage, SampleLessonPage } from '../../components/RouteComponents';
import { cookies } from 'next/headers';
import { apiOrigin } from '../../server/api-origin.mjs';
import { notFound, redirect } from 'next/navigation';
import { Header, Footer } from '../../components/Header';
import { publicTitles } from '../../lib/public-titles';
import { getLocale } from '../../lib/server-locale';
import { translator, translateText } from '../../lib/locale';
import { AppShell } from '../../components/AppShell';
import { resolveSampleLearningPath } from '../../lib/learning-routes';
import { sampleCourse } from '../../lib/learning-content';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const locale = await getLocale();
  const t = translator(locale);
  const { path } = await params;
  const route = resolveSampleLearningPath(path);
  const offset =
    path[0] === 'courses'
      ? 1
      : path[0] === 'learn' && path[1] === 'courses'
        ? 2
        : 0;
  if (offset && path[offset] && !route) {
    try {
      const response = await fetch(
        apiOrigin() + '/api/academy/courses/' +
          encodeURIComponent(path[offset]) + '?view=summary',
        { cache: 'no-store', signal: AbortSignal.timeout(3000) },
      );
      if (response.ok) {
        const { data } = await response.json();
        const lesson = data.lessons.find(
          (l: { slug: string }) => l.slug === path[offset + 1],
        );
        return {
          title: lesson
            ? lesson.content[locale].title
            : data.metadata.title[locale],
          description: data.metadata.description[locale],
        };
      }
    } catch {
      /* The page reports service availability; metadata remains safe. */
    }
  }
  return {
    title:
      route?.kind === 'lesson'
        ? translateText(route.lesson.title, locale)
        : route?.kind === 'course'
          ? translateText(sampleCourse.title, locale)
          : route?.kind === 'catalog'
            ? t('page.001')
            : (translateText(publicTitles[path[0]], locale) ?? t('page.002')),
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const locale = await getLocale();
  const t = translator(locale);
  const { path } = await params;
  const area = path[0];
  // Legacy entry point shares the existing database-backed ADMIN protection.
  // No separate password, role, or authorization bypass is introduced.
  if (area === 'SRAM' && path.length === 1) redirect('/admin/dashboard');
  const learning = resolveSampleLearningPath(path);
  const catalogOffset =
    area === 'courses' ? 1 : area === 'learn' && path[1] === 'courses' ? 2 : 0;
  const databaseSlugs = [
    'javascript',
    'nodejs',
    'reactjs',
    'smm',
    'graphic-design',
  ];
  if (
    catalogOffset &&
    path.length > catalogOffset &&
    path.length <= catalogOffset + 2 &&
    (databaseSlugs.includes(path[catalogOffset]) ||
      /^[0-9a-f-]{36}$/i.test(path[catalogOffset]))
  ) {
    return (
      <>
        <Header />
        <main id="main" className="learning-main">
          <AcademyPage
            key={path.join('/')}
            slug={path[catalogOffset]}
            lessonSlug={path[catalogOffset + 1]}
            basePath={catalogOffset === 1 ? '/courses' : '/learn/courses'}
          />
        </main>
        <Footer />
      </>
    );
  }

  if (learning) {
    if (learning.kind === 'not-found') notFound();
    return (
      <>
        <Header />
        <main id="main" className="learning-main">
          {learning.kind === 'catalog' ? (
            <CourseCatalog
              basePath={learning.basePath}
              localOnly={process.env.ARMTEC_OFFLINE_PREVIEW === 'true'}
            />
          ) : learning.kind === 'course' ? (
            <SampleCoursePage basePath={learning.basePath} />
          ) : (
            <SampleLessonPage
              basePath={learning.basePath}
              lesson={learning.lesson}
            />
          )}
        </main>
        <Footer />
      </>
    );
  }
  if (['learn', 'teacher', 'admin'].includes(area)) {
    const sections: Record<string, string[]> = {
      learn: [
        'dashboard',
        'courses',
        'topics',
        'tasks',
        'skills',
        'history',
        'assessments',
        'profile',
      ],
      teacher: [
        'academy',
        'dashboard',
        'groups',
        'learners',
        'tasks',
        'assessments',
        'analytics',
        'reports',
        'profile',
      ],
      admin: [
        'tests',
        'academy',
        'dashboard',
        'users',
        'groups',
        'courses',
        'topics',
        'skills',
        'tasks',
        'assessments',
        'ai-settings',
        'runner',
        'audit',
        'settings',
        'system',
        'profile',
      ],
    };
    if (path.length < 2 || !sections[area].includes(path[1]) || path.length > 4)
      notFound();
    let user;
    try {
      const response = await fetch(`${apiOrigin()}/api/me`, {
        headers: { cookie: (await cookies()).toString() },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      const body = await response.json();
      if (!body.ok) redirect('/login');
      user = body.data;
    } catch (e) {
      if ((e as Error).message === 'NEXT_REDIRECT') throw e;
      return (
        <>
          <Header />
          <main id="main" className="container public-page">
            <h1>{t('page.003')}</h1>
            <p>{t('page.004')}</p>
            <a className="button" href="/login">
              {t('page.005')}
            </a>
          </main>
        </>
      );
    }
    if (
      (area === 'admin' && user.role !== 'ADMIN') ||
      (area === 'teacher' && !['TEACHER', 'ADMIN'].includes(user.role))
    )
      return (
        <>
          <Header />
          <main className="container public-page" id="main">
            <h1>{t('page.006')}</h1>
            <p>{t('page.007')}</p>
          </main>
        </>
      );
    return (
      <AppShell area={area as 'learn' | 'teacher' | 'admin'} user={user}>
        {area === 'admin' && path[1] === 'tests' ? (
          <ProgrammingQuizAdmin />
        ) : ['teacher', 'admin'].includes(area) && path[1] === 'academy' ? (
          <AcademyStaff />
        ) : area === 'teacher' &&
          path[1] === 'tasks' &&
          (path[2] === 'new' || path[3] === 'edit') ? (
          <TaskForm taskId={path[2] === 'new' ? undefined : path[2]} />
        ) : area === 'learn' && path[1] === 'tasks' && path[2] ? (
          <TaskWorkspace taskId={path[2]} />
        ) : (
          <DataView area={area} segments={path.slice(1)} />
        )}
      </AppShell>
    );
  }
  if (path.length !== 1) notFound();
  if (['login', 'register', 'forgot-password', 'reset-password'].includes(area))
    return (
      <>
        <Header />
        <main id="main">
          <AuthForm key={area} mode={area} />
        </main>
        <Footer />
      </>
    );
  if (!publicTitles[area]) notFound();
  return (
    <>
      <Header />
      <main id="main">
        <PublicPage slug={area} />
      </main>
      <Footer />
    </>
  );
}
