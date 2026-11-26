import { cookies } from 'next/headers';
import { apiOrigin } from '../../../server/api-origin.mjs';
import { redirect, notFound } from 'next/navigation';
import { Header, Footer } from '../../../components/Header';
import { ProgrammingTests } from '../../../components/tests/ProgrammingTests';
import { getLocale } from '../../../lib/server-locale';
import { translator } from '../../../lib/locale';
export async function generateMetadata() {
  return { title: translator(await getLocale())('Quiz.nav') };
}
export default async function TestsPage({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const { segments = [] } = await params;
  if (
    !(
      segments.length === 0 ||
      (segments.length === 1 && segments[0] === 'statistics') ||
      (segments.length === 2 &&
        (segments[1] === 'quiz' || segments[0] === 'results'))
    )
  )
    notFound();
  let response;
  try {
    response = await fetch(`${apiOrigin()}/api/auth/me`, {
      headers: { cookie: (await cookies()).toString() },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    response = null;
  }
  if (response?.status === 401) redirect('/login');
  return (
    <>
      <Header />
      <main id="main">
        <ProgrammingTests
          key={segments.join('/')}
          segments={segments}
          unavailable={!response?.ok}
        />
      </main>
      <Footer />
    </>
  );
}
